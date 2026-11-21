"use server";

import { getGroup } from "@student/core/groups";
import { groupIdSchema } from "@student/core/groups/rules";
import { cancelLesson, createLesson, moveLesson } from "@student/core/schedule";
import { lessonInput, lessonInterval, lessonTimes } from "@student/core/schedule/rules";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { getDb } from "../lib/auth";
import { requireUser } from "../lib/session";

async function requireOwner(groupId: string) {
  const user = await requireUser();
  if (!groupIdSchema.safeParse(groupId).success) notFound();
  const db = getDb();
  const group = await getGroup(db, user.id, groupId);
  if (group?.role !== "owner") notFound();
  return { db, user, group };
}

function refreshSchedule(groupId: string) {
  revalidatePath("/");
  revalidatePath(`/groups/${groupId}`);
}

function times(data: FormData) {
  return { startsAt: data.get("startsAt"), endsAt: data.get("endsAt") };
}

const timeError = "Укажите однозначное время начала и окончания. Окончание должно быть позже начала.";

export async function createLessonAction(groupId: string, _previous: string, data: FormData) {
  const { db, user, group } = await requireOwner(groupId);
  const parsed = lessonInput.safeParse({
    ...times(data), title: data.get("title"), kind: data.get("kind"),
    location: data.get("location"), meetingUrl: data.get("meetingUrl"),
  });
  if (!parsed.success) return "Проверьте название, тип, время и укажите аудиторию или HTTPS-ссылку.";
  const interval = lessonInterval(parsed.data, group.timezone);
  if (!interval) return timeError;
  const { kind, title, location, meetingUrl } = parsed.data;
  if (!await createLesson(db, user.id, groupId, { ...interval, kind, title, location: location || null, meetingUrl: meetingUrl || null })) notFound();

  refreshSchedule(groupId);
  return "Занятие добавлено.";
}

export async function moveLessonAction(groupId: string, lessonId: string, _previous: string, data: FormData) {
  const { db, user, group } = await requireOwner(groupId);
  if (!groupIdSchema.safeParse(lessonId).success) notFound();
  const parsed = lessonTimes.safeParse(times(data));
  const interval = parsed.success ? lessonInterval(parsed.data, group.timezone) : null;
  if (!interval) return timeError;

  const lesson = await moveLesson(db, user.id, groupId, lessonId, interval);
  refreshSchedule(groupId);
  return lesson ? "Занятие перенесено." : "Перенос недоступен. Занятие отменено или отсутствует в группе.";
}

export async function cancelLessonAction(groupId: string, lessonId: string) {
  const { db, user } = await requireOwner(groupId);
  if (!groupIdSchema.safeParse(lessonId).success) notFound();
  if (!await cancelLesson(db, user.id, groupId, lessonId)) notFound();
  refreshSchedule(groupId);
}
