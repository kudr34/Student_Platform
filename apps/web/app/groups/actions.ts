"use server";

import { createGroup, createInvite, joinGroup, revokeInvite } from "@student/core/groups";
import { createGroupSchema, groupIdSchema, inviteTokenSchema } from "@student/core/groups/rules";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getDb } from "../lib/auth";
import { inviteCreationUnknown } from "../lib/form-feedback";
import { runServerAction } from "../lib/server-action";
import { requireActionUser } from "../lib/session";

export async function createGroupAction(_previous: string, data: FormData) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    const parsed = createGroupSchema.safeParse({ name: data.get("name"), timezone: data.get("timezone") });
    if (!parsed.success) return parsed.error.issues[0].message;

    const group = await createGroup(getDb(), user.id, parsed.data);
    redirect(`/groups/${group.id}`);
  }, "Не удалось завершить создание группы. Проверьте список групп перед повтором.");
}

export async function createInviteAction(groupId: string) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    if (!groupIdSchema.safeParse(groupId).success) notFound();
    const appUrl = new URL(process.env.BETTER_AUTH_URL ?? "");
    if (appUrl.protocol !== "http:" && appUrl.protocol !== "https:") throw new Error("Invalid public application URL.");
    const invite = await createInvite(getDb(), user.id, groupId);
    if (!invite) return "Группа недоступна или у вас нет прав создавать приглашения.";

    revalidatePath(`/groups/${groupId}`);
    return { id: invite.id, url: new URL(`/invite/${invite.token}`, appUrl.origin).href };
  }, inviteCreationUnknown);
}

export async function revokeInviteAction(groupId: string, inviteId: string) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    if (!groupIdSchema.safeParse(groupId).success || !groupIdSchema.safeParse(inviteId).success) notFound();
    if (!await revokeInvite(getDb(), user.id, groupId, inviteId)) {
      return "Приглашение уже отозвано или недоступно. Обновите страницу.";
    }
    revalidatePath(`/groups/${groupId}`);
    return "Приглашение отозвано.";
  }, "Не удалось отозвать приглашение. Обновите страницу и проверьте его статус.");
}

export async function joinGroupAction(token: string) {
  return runServerAction(async () => {
    if (!inviteTokenSchema.safeParse(token).success) notFound();
    const user = await requireActionUser();
    const groupId = await joinGroup(getDb(), user.id, token);
    if (!groupId) return "Приглашение больше недоступно. Попросите преподавателя прислать новую ссылку.";
    redirect(`/groups/${groupId}`);
  }, "Не удалось завершить вступление. Проверьте список групп перед повтором.");
}
