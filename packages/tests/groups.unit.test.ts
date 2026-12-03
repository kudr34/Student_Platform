import assert from "node:assert/strict";
import { test } from "node:test";
import { canManageInvites, createGroupSchema, inviteStatus, loginReturnPath } from "@student/core/groups/rules";

test("group input checks the trimmed name and IANA timezone", () => {
  assert.deepEqual(createGroupSchema.parse({ name: "  Математика  ", timezone: "Europe/Moscow" }), {
    name: "Математика", timezone: "Europe/Moscow",
  });
  assert.equal(createGroupSchema.parse({ name: "Математика", timezone: " москва " }).timezone, "Europe/Moscow");
  assert.equal(createGroupSchema.safeParse({ name: "  ", timezone: "UTC" }).success, false);
  assert.equal(createGroupSchema.safeParse({ name: "Lab\0", timezone: "UTC" }).success, false);
  assert.equal(createGroupSchema.safeParse({ name: "Lab", timezone: "Unknown/Zone" }).success, false);
});

test("an invitation expires at its deadline and a revoked link stays invalid", () => {
  const expiresAt = new Date("2026-11-22T00:00:00Z");
  const beforeDeadline = new Date(expiresAt.getTime() - 1);
  assert.equal(inviteStatus({ expiresAt, revokedAt: null }, beforeDeadline), "active");
  assert.equal(inviteStatus({ expiresAt, revokedAt: null }, expiresAt), "expired");
  assert.equal(inviteStatus({ expiresAt, revokedAt: beforeDeadline }, beforeDeadline), "revoked");
});

test("only a group's owner may manage its invites", () => {
  assert.equal(canManageInvites("owner"), true);
  assert.equal(canManageInvites("student"), false);
  assert.equal(canManageInvites(undefined), false);
});

test("authentication accepts only known local routes as return destinations", () => {
  const path = `/invite/${"a".repeat(43)}`;
  const uuid = "26b94653-f326-4ba9-be71-28af36df6e9b";
  for (const valid of [path, "/groups", "/chats", "/progress", `/groups/${uuid}`, `/assignments/${uuid}`]) {
    assert.equal(loginReturnPath(valid), valid);
  }
  for (const invalid of [undefined, [path], "/groups/123", "https://example.com", "//example.com", path + "/extra", `/groups/${uuid}?next=/`]) {
    assert.equal(loginReturnPath(invalid), "/");
  }
});
