"use server";

import { getGroup } from "@student/core/groups";
import { groupIdSchema } from "@student/core/groups/rules";
import { cancelLesson, createLesson, editLesson, moveLesson, type LessonDetails } from "@student/core/schedule";
import { lessonDetailsInput, lessonInput, lessonInterval, lessonSnapshot, lessonTimes, type LessonSnapshot } from "@student/core/schedule/rules";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { getDb } from "../lib/auth";
import { runServerAction } from "../lib/server-action";
import { requireActionUser } from "../lib/session";

async function requireOwner(groupId: string) {
  const user = await requireActionUser();
  if (!groupIdSchema.safeParse(groupId).success) notFound();
  const db = getDb();
  const group = await getGroup(db, user.id, groupId);
  if (group?.role !== "owner") return null;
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
const pastStartError = "Начало занятия должно быть позже текущего времени в часовом поясе группы.";
const accessError = "Группа недоступна или у вас нет прав изменять расписание.";

function details(data: FormData) {
  return {
    title: data.get("title"), kind: data.get("kind"),
    location: data.get("location"), meetingUrl: data.get("meetingUrl"),
  };
}

export async function editLessonAction(groupId: string, lessonId: string, expected: LessonDetails, data: FormData) {
  return runServerAction(async () => {
    const owner = await requireOwner(groupId);
    if (!owner) return accessError;
    if (!groupIdSchema.safeParse(lessonId).success) notFound();

    const parsed = lessonDetailsInput.safeParse(details(data));
    if (!parsed.success) return parsed.error.issues[0].message;
    const { title, kind, location, meetingUrl } = parsed.data;
    const input = { title, kind, location: location || null, meetingUrl: meetingUrl || null };
    if (!await editLesson(owner.db, owner.user.id, groupId, lessonId, expected, input)) {
      return "Занятие изменилось или недоступно. Обновите страницу и проверьте актуальные данные.";
    }
    refreshSchedule(groupId);
    return input;
  }, "Не удалось сохранить занятие. Проверьте расписание перед повтором.");
}

export async function createLessonAction(groupId: string, _previous: string, data: FormData) {
  return runServerAction(async () => {
    const owner = await requireOwner(groupId);
    if (!owner) return accessError;
    const { db, user, group } = owner;
    const parsed = lessonInput.safeParse({ ...times(data), ...details(data) });
    if (!parsed.success) return parsed.error.issues[0].message;
    const interval = lessonInterval(parsed.data, group.timezone);
    if (!interval) return timeError;
    if (interval.startsAt <= new Date()) return pastStartError;
    const { kind, title, location, meetingUrl } = parsed.data;
    if (!await createLesson(db, user.id, groupId, { ...interval, kind, title, location: location || null, meetingUrl: meetingUrl || null })) return accessError;

    refreshSchedule(groupId);
    return "Занятие добавлено.";
  }, "Не удалось завершить создание занятия. Проверьте расписание перед повтором.");
}

export async function moveLessonAction(groupId: string, lessonId: string, expected: LessonSnapshot, data: FormData) {
  return runServerAction(async () => {
    const owner = await requireOwner(groupId);
    if (!owner) return accessError;
    const { db, user, group } = owner;
    if (!groupIdSchema.safeParse(lessonId).success) notFound();
    const original = lessonSnapshot.safeParse(expected);
    if (!original.success) notFound();
    const parsed = lessonTimes.safeParse(times(data));
    const interval = parsed.success ? lessonInterval(parsed.data, group.timezone) : null;
    if (!interval) return timeError;
    if (interval.startsAt <= new Date()) return pastStartError;

    const lesson = await moveLesson(db, user.id, groupId, lessonId, original.data, interval);
    refreshSchedule(groupId);
    if (!lesson) return "Занятие уже изменено или недоступно. Проверьте расписание.";
    return { startsAt: lesson.startsAt.toISOString(), endsAt: lesson.endsAt.toISOString() };
  }, "Не удалось завершить перенос. Проверьте время занятия в расписании перед повтором.");
}

export async function cancelLessonAction(groupId: string, lessonId: string, expected: LessonSnapshot) {
  return runServerAction(async () => {
    const owner = await requireOwner(groupId);
    if (!owner) return accessError;
    const { db, user } = owner;
    if (!groupIdSchema.safeParse(lessonId).success) notFound();
    const original = lessonSnapshot.safeParse(expected);
    if (!original.success) notFound();
    const lesson = await cancelLesson(db, user.id, groupId, lessonId, original.data);
    refreshSchedule(groupId);
    if (!lesson) return "Занятие уже изменено или недоступно. Проверьте расписание перед отменой.";
    return "Занятие отменено.";
  }, "Не удалось отменить занятие. Обновите расписание и проверьте его статус.");
}
