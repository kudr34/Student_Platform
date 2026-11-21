import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { user } from "@student/core/db";
import { createGroup, createInvite, getGroup, getInvite, joinGroup, listGroups, listInvites, revokeInvite } from "@student/core/groups";
import { inArray } from "drizzle-orm";
import { connectTestDatabase } from "./test-database";

const { db, pool, prepare } = connectTestDatabase();
const users: string[] = [];
const groups: string[] = [];
before(prepare);

after(async () => {
  try {
    if (groups.length) await pool.query("delete from groups where id = any($1::uuid[])", [groups]);
    if (users.length) await db.delete(user).where(inArray(user.id, users));
  } finally {
    await pool.end();
  }
});

async function account() {
  const id = randomUUID();
  await db.insert(user).values({ id, name: "Тестовый пользователь", email: `${id}@example.com` });
  users.push(id);
  return id;
}

async function group(owner: string) {
  const result = await createGroup(db, owner, { name: "Тестовая группа", timezone: "UTC" });
  groups.push(result.id);
  return result.id;
}

test("group creation assigns an owner and rolls back if membership cannot be saved", async () => {
  const owner = await account();
  const groupId = await group(owner);
  assert.equal((await getGroup(db, owner, groupId))?.role, "owner");

  const name = randomUUID();
  await assert.rejects(createGroup(db, randomUUID(), { name, timezone: "UTC" }));
  assert.equal((await pool.query("select id from groups where name = $1", [name])).rowCount, 0);
});

test("an owner in one group is a student in another and cannot manage its invitations", async () => {
  const first = await account();
  const second = await account();
  const a = await group(first);
  const b = await group(second);
  const invite = await createInvite(db, second, b);
  assert.ok(invite);

  assert.equal(await getGroup(db, first, b), undefined);
  assert.equal(await listInvites(db, first, b), null);
  assert.equal(await joinGroup(db, first, invite.token), b);
  assert.equal((await getGroup(db, first, a))?.role, "owner");
  assert.equal((await getGroup(db, first, b))?.role, "student");
  assert.equal(await createInvite(db, first, b), null);
  assert.equal(await listInvites(db, first, b), null);
  assert.equal(await revokeInvite(db, first, b, invite.id), false);
  assert.equal(await revokeInvite(db, first, a, invite.id), false);
  assert.equal((await getInvite(db, invite.token)).status, "active");
  assert.ok(await createInvite(db, first, a));
  assert.equal(await getGroup(db, second, a), undefined);
  assert.deepEqual(new Map((await listGroups(db, first)).map(({ id, role }) => [id, role])),
    new Map([[a, "owner"], [b, "student"]]));
});

test("one invite works for multiple users and repeated joins preserve role and join time", async () => {
  const owner = await account();
  const student = await account();
  const anotherStudent = await account();
  const groupId = await group(owner);
  const invite = await createInvite(db, owner, groupId);
  assert.ok(invite);
  assert.equal(invite.expiresAt.getTime() - Date.now() > 6 * 24 * 60 * 60 * 1000, true);
  const { rows } = await pool.query("select token_hash from invites where id = $1", [invite.id]);
  assert.equal(rows[0].token_hash, createHash("sha256").update(invite.token).digest("hex"));

  const originalOwner = await getGroup(db, owner, groupId);
  assert.equal(await joinGroup(db, owner, invite.token), groupId);
  assert.deepEqual(await getGroup(db, owner, groupId), originalOwner);

  assert.deepEqual(await Promise.all([
    joinGroup(db, student, invite.token),
    joinGroup(db, student, invite.token),
  ]), [groupId, groupId]);
  assert.equal(await joinGroup(db, anotherStudent, invite.token), groupId);

  const membership = await getGroup(db, student, groupId);
  assert.equal(membership?.role, "student");
  assert.equal(await joinGroup(db, student, invite.token), groupId);
  assert.deepEqual(await getGroup(db, student, groupId), membership);
  assert.equal((await pool.query("select user_id from memberships where group_id = $1", [groupId])).rowCount, 3);
});

test("a previously opened invitation cannot be used after revocation or expiry", async () => {
  const owner = await account();
  const student = await account();
  const groupId = await group(owner);
  const revoked = await createInvite(db, owner, groupId);
  const expired = await createInvite(db, owner, groupId);
  assert.ok(revoked && expired);
  assert.equal((await getInvite(db, revoked.token)).status, "active");

  assert.equal(await revokeInvite(db, owner, groupId, revoked.id), true);
  const beforeRetry = await listInvites(db, owner, groupId);
  assert.deepEqual(beforeRetry?.map(({ id }) => id), [expired.id]);
  assert.equal(await revokeInvite(db, owner, groupId, revoked.id), false);
  assert.deepEqual(await listInvites(db, owner, groupId), beforeRetry);

  await pool.query("update invites set expires_at = now() where id = $1", [expired.id]);
  assert.equal((await getInvite(db, revoked.token)).status, "revoked");
  assert.equal((await getInvite(db, expired.token)).status, "expired");
  for (const token of [revoked.token, expired.token, "a".repeat(43)]) {
    assert.equal(await joinGroup(db, student, token), null);
  }
  assert.equal(await getGroup(db, student, groupId), undefined);
});
