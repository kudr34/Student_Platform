import assert from "node:assert/strict";
import { test } from "node:test";
import { canManageInvites, createGroupSchema, inviteReturnPath, inviteStatus } from "@student/core/groups/rules";

test("group input checks the trimmed name and IANA timezone", () => {
  assert.deepEqual(createGroupSchema.parse({ name: "  Математика  ", timezone: "Europe/Moscow" }), {
    name: "Математика", timezone: "Europe/Moscow",
  });
  assert.equal(createGroupSchema.parse({ name: "Математика", timezone: " москва " }).timezone, "Europe/Moscow");
  assert.equal(createGroupSchema.safeParse({ name: "  ", timezone: "UTC" }).success, false);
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

test("authentication only accepts an invitation path as a return destination", () => {
  const path = `/invite/${"a".repeat(43)}`;
  assert.equal(inviteReturnPath(path), path);
  for (const invalid of [undefined, [path], "/groups/123", "https://example.com", "//example.com", path + "/extra"]) {
    assert.equal(inviteReturnPath(invalid), "/");
  }
});
