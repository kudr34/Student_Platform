"use server";

import { createGroup, createInvite, joinGroup, revokeInvite } from "@student/core/groups";
import { createGroupSchema, groupIdSchema, inviteTokenSchema } from "@student/core/groups/rules";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getDb } from "../lib/auth";
import { requireUser } from "../lib/session";

export async function createGroupAction(_previous: string, data: FormData) {
  const user = await requireUser();
  const parsed = createGroupSchema.safeParse({ name: data.get("name"), timezone: data.get("timezone") });
  if (!parsed.success) return parsed.error.issues[0].message;

  const group = await createGroup(getDb(), user.id, parsed.data);
  redirect(`/groups/${group.id}`);
}

export async function createInviteAction(groupId: string) {
  const user = await requireUser();
  if (!groupIdSchema.safeParse(groupId).success) notFound();
  const invite = await createInvite(getDb(), user.id, groupId);
  if (!invite) return { error: "Приглашения доступны только владельцу группы." };

  revalidatePath(`/groups/${groupId}`);
  return { id: invite.id, url: new URL(`/invite/${invite.token}`, process.env.BETTER_AUTH_URL).href };
}

export async function revokeInviteAction(groupId: string, inviteId: string) {
  const user = await requireUser();
  if (!groupIdSchema.safeParse(groupId).success || !groupIdSchema.safeParse(inviteId).success) notFound();
  await revokeInvite(getDb(), user.id, groupId, inviteId);
  revalidatePath(`/groups/${groupId}`);
}

export async function joinGroupAction(token: string) {
  if (!inviteTokenSchema.safeParse(token).success) notFound();
  const path = `/invite/${token}`;
  const user = await requireUser(path);
  const groupId = await joinGroup(getDb(), user.id, token);
  redirect(groupId ? `/groups/${groupId}` : path);
}
