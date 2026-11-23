"use server";

import { editAssignment, gradeAnswer, publishAssignment, saveAnswer, type AssignmentContent } from "@student/core/assignments";
import { answerInput, assignmentContentInput, assignmentInput, gradeInput, revisionInput } from "@student/core/assignments/rules";
import { getGroup } from "@student/core/groups";
import { groupIdSchema } from "@student/core/groups/rules";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { getDb } from "../lib/auth";
import { futureCourseTime } from "../lib/course-format";
import { answerSaved, linkForFile } from "../lib/form-feedback";
import { runServerAction } from "../lib/server-action";
import { requireActionUser } from "../lib/session";

export async function publishAction(groupId: string, _previous: string, data: FormData) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    if (!groupIdSchema.safeParse(groupId).success) notFound();
    const db = getDb();
    const group = await getGroup(db, user.id, groupId);
    if (group?.role !== "owner") return "Группа недоступна или у вас нет прав публиковать задания.";

    const parsed = assignmentInput.safeParse({
      title: data.get("title"), description: data.get("description"), deadline: data.get("deadline"),
    });
    if (!parsed.success) return parsed.error.issues[0].message;
    const deadlineAt = futureCourseTime(parsed.data.deadline, group.timezone);
    if (deadlineAt === "invalid") return "Укажите однозначное местное время в часовом поясе группы.";
    if (deadlineAt === "past") return "Дедлайн должен быть позже текущего времени в часовом поясе группы.";
    const { title, description } = parsed.data;
    const assignment = await publishAssignment(db, user.id, groupId, { title, description, deadlineAt });
    if (!assignment) return "Группа недоступна или у вас нет прав публиковать задания.";
    revalidatePath("/");
    revalidatePath(`/groups/${groupId}`);
    redirect(`/assignments/${assignment.id}`);
  }, "Не удалось завершить публикацию. Проверьте список заданий перед повтором.");
}

export async function editAssignmentAction(groupId: string, assignmentId: string, expected: AssignmentContent, data: FormData) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    if (!groupIdSchema.safeParse(groupId).success || !groupIdSchema.safeParse(assignmentId).success) notFound();

    const parsed = assignmentContentInput.safeParse({ title: data.get("title"), description: data.get("description") });
    if (!parsed.success) return parsed.error.issues[0].message;
    if (!await editAssignment(getDb(), user.id, groupId, assignmentId, expected, parsed.data)) {
      return "Задание изменилось или недоступно. Обновите страницу и проверьте актуальные данные.";
    }
    revalidatePath("/");
    revalidatePath(`/groups/${groupId}`);
    revalidatePath(`/assignments/${assignmentId}`);
    return parsed.data;
  }, "Не удалось сохранить задание. Проверьте его перед повтором.");
}

export async function submitAction(assignmentId: string, revision: number, _previous: string, data: FormData) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    if (!groupIdSchema.safeParse(assignmentId).success || !revisionInput.safeParse(revision).success) notFound();

    const text = data.get("text");
    const url = data.get("url");
    if (text instanceof File || url instanceof File) return linkForFile;
    const parsed = answerInput.safeParse({ text, url });
    if (!parsed.success) return parsed.error.issues[0].message;
    const outcome = await saveAnswer(getDb(), user.id, assignmentId, revision, parsed.data);
    if (outcome === "forbidden") return "Задание недоступно или у вас нет прав сдавать ответ.";

    revalidatePath(`/assignments/${assignmentId}`);
    revalidatePath("/groups", "layout");
    revalidatePath("/");
    if (outcome === "closed") return "Срок сдачи истёк или задание вам не назначено.";
    if (outcome === "conflict") return "Ответ изменился или уже оценён. Ниже показана сохранённая версия. Проверьте её перед повторной отправкой.";
    return answerSaved;
  }, "Не удалось завершить сохранение. Проверьте сохранённую версию ответа перед повтором.");
}

export async function gradeAction(assignmentId: string, submissionId: string, revision: number, _previous: string, data: FormData) {
  return runServerAction(async () => {
    const user = await requireActionUser();
    if (!groupIdSchema.safeParse(assignmentId).success || !groupIdSchema.safeParse(submissionId).success ||
      !revisionInput.safeParse(revision).success || revision < 1) notFound();

    const grade = gradeInput.safeParse(data.get("grade"));
    if (!grade.success) return "Выберите целую оценку от 1 до 5.";
    const outcome = await gradeAnswer(getDb(), user.id, assignmentId, submissionId, revision, grade.data);
    if (outcome === "forbidden") return "Работа недоступна или у вас нет прав выставлять оценку.";
    revalidatePath(`/assignments/${assignmentId}`);
    revalidatePath("/groups", "layout");
    return outcome === "conflict" ? "Работа изменилась или уже проверена. Просмотрите актуальный ответ." : "";
  }, "Не удалось завершить выставление оценки. Проверьте текущую оценку перед повтором.");
}
