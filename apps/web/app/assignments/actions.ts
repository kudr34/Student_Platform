"use server";

import { gradeAnswer, publishAssignment, saveAnswer } from "@student/core/assignments";
import { answerInput, assignmentInput, deadlineFromLocal, gradeInput, revisionInput } from "@student/core/assignments/rules";
import { getGroup } from "@student/core/groups";
import { groupIdSchema } from "@student/core/groups/rules";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getDb } from "../lib/auth";
import { requireUser } from "../lib/session";

export async function publishAction(groupId: string, _previous: string, data: FormData) {
  const user = await requireUser();
  if (!groupIdSchema.safeParse(groupId).success) notFound();
  const db = getDb();
  const group = await getGroup(db, user.id, groupId);
  if (group?.role !== "owner") notFound();

  const parsed = assignmentInput.safeParse({
    title: data.get("title"), description: data.get("description"), deadline: data.get("deadline"),
  });
  if (!parsed.success) return "Проверьте название, описание и дату дедлайна.";
  const deadlineAt = deadlineFromLocal(parsed.data.deadline, group.timezone);
  if (!deadlineAt) return "Укажите однозначное местное время в часовом поясе группы.";
  const { title, description } = parsed.data;
  const assignment = await publishAssignment(db, user.id, groupId, { title, description, deadlineAt });
  if (!assignment) notFound();
  revalidatePath("/");
  revalidatePath(`/groups/${groupId}`);
  redirect(`/assignments/${assignment.id}`);
}

export async function submitAction(assignmentId: string, revision: number, _previous: string, data: FormData) {
  const user = await requireUser();
  if (!groupIdSchema.safeParse(assignmentId).success || !revisionInput.safeParse(revision).success) notFound();

  const parsed = answerInput.safeParse({ text: data.get("text"), url: data.get("url") });
  if (!parsed.success) return "Введите текст ответа или корректную HTTPS-ссылку.";
  const outcome = await saveAnswer(getDb(), user.id, assignmentId, revision, parsed.data);
  if (outcome === "forbidden") notFound();

  revalidatePath(`/assignments/${assignmentId}`);
  revalidatePath("/groups", "layout");
  revalidatePath("/");
  if (outcome === "closed") return "Срок сдачи истёк или задание вам не назначено.";
  if (outcome === "conflict") return "Ответ изменился или уже оценён. Ниже показана сохранённая версия. Проверьте её перед повторной отправкой.";
  return "Ответ сохранён.";
}

export async function gradeAction(assignmentId: string, submissionId: string, revision: number, _previous: string, data: FormData) {
  const user = await requireUser();
  if (!groupIdSchema.safeParse(assignmentId).success || !groupIdSchema.safeParse(submissionId).success ||
    !revisionInput.safeParse(revision).success || revision < 1) notFound();

  const grade = gradeInput.safeParse(data.get("grade"));
  if (!grade.success) return "Выберите целую оценку от 1 до 5.";
  const outcome = await gradeAnswer(getDb(), user.id, assignmentId, submissionId, revision, grade.data);
  if (outcome === "forbidden") notFound();
  revalidatePath(`/assignments/${assignmentId}`);
  revalidatePath("/groups", "layout");
  return outcome === "conflict" ? "Работа изменилась или уже проверена. Просмотрите актуальный ответ." : "";
}
