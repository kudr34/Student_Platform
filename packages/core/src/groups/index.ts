import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { groups, invites, memberships } from "../db/group-schema";
import { canManageInvites, inviteStatus } from "./rules";

type Database = ReturnType<typeof connectDatabase>["db"];
const inviteLifetimeMs = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createGroup(db: Database, userId: string, data: { name: string; timezone: string }) {
  return db.transaction(async (tx) => {
    const [group] = await tx.insert(groups).values(data).returning();
    await tx.insert(memberships).values({ groupId: group.id, userId, role: "owner" });
    return group;
  });
}

export function listGroups(db: Database, userId: string) {
  return db.select({ id: groups.id, name: groups.name, role: memberships.role })
    .from(memberships)
    .innerJoin(groups, eq(groups.id, memberships.groupId))
    .where(eq(memberships.userId, userId))
    .orderBy(desc(groups.createdAt));
}

export async function getGroup(db: Database, userId: string, groupId: string) {
  const [group] = await db.select({
    id: groups.id,
    name: groups.name,
    timezone: groups.timezone,
    role: memberships.role,
    joinedAt: memberships.joinedAt,
  }).from(memberships)
    .innerJoin(groups, eq(groups.id, memberships.groupId))
    .where(and(eq(groups.id, groupId), eq(memberships.userId, userId)));
  return group;
}

export async function listInvites(db: Database, userId: string, groupId: string) {
  const group = await getGroup(db, userId, groupId);
  if (!canManageInvites(group?.role)) return null;

  return db.select({ id: invites.id, expiresAt: invites.expiresAt, revokedAt: invites.revokedAt })
    .from(invites)
    .where(and(eq(invites.groupId, groupId), isNull(invites.revokedAt)))
    .orderBy(desc(invites.expiresAt));
}

export async function createInvite(db: Database, userId: string, groupId: string) {
  const group = await getGroup(db, userId, groupId);
  if (!canManageInvites(group?.role)) return null;

  const token = randomBytes(32).toString("base64url");
  const [invite] = await db.insert(invites).values({
    groupId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + inviteLifetimeMs),
  }).returning({ id: invites.id, expiresAt: invites.expiresAt });

  return { ...invite, token };
}

export async function revokeInvite(db: Database, userId: string, groupId: string, inviteId: string) {
  const group = await getGroup(db, userId, groupId);
  if (!canManageInvites(group?.role)) return false;

  const [revoked] = await db.update(invites).set({ revokedAt: new Date() })
    .where(and(eq(invites.id, inviteId), eq(invites.groupId, groupId), isNull(invites.revokedAt)))
    .returning({ id: invites.id });
  return Boolean(revoked);
}

export async function getInvite(db: Database, token: string) {
  const [invite] = await db.select({
    groupName: groups.name,
    expiresAt: invites.expiresAt,
    revokedAt: invites.revokedAt,
  }).from(invites)
    .innerJoin(groups, eq(groups.id, invites.groupId))
    .where(eq(invites.tokenHash, hashToken(token)));

  if (!invite) return { status: "missing" } as const;
  const status = inviteStatus(invite);
  return status === "active" ? { status, groupName: invite.groupName } as const : { status } as const;
}

export async function joinGroup(db: Database, userId: string, token: string) {
  return db.transaction(async (tx) => {
    // Revocation updates this same row, so the check and insert cannot race a revoke.
    const [invite] = await tx.select().from(invites)
      .where(eq(invites.tokenHash, hashToken(token)))
      .for("update");

    if (!invite || inviteStatus(invite) !== "active") return null;

    await tx.insert(memberships).values({ groupId: invite.groupId, userId, role: "student" })
      .onConflictDoNothing({ target: [memberships.groupId, memberships.userId] });
    return invite.groupId;
  });
}
