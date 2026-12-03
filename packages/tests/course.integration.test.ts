import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
  assignmentDetails, calendarDeadlines, editAssignment, gradeAnswer, groupAssignments, groupJournal,
  overdueDeadlines, publishAssignment, saveAnswer, studentProgress, upcomingDeadlines,
} from "@student/core/assignments";
import { submissionStatus } from "@student/core/assignments/rules";
import { user } from "@student/core/db";
import { createGroup, createInvite, joinGroup } from "@student/core/groups";
import { cancelLesson, createLesson, editLesson, groupLessons, monthLessons, moveLesson } from "@student/core/schedule";
import { inArray } from "drizzle-orm";
import { connectTestDatabase } from "./test-database";

const { db, pool, prepare } = connectTestDatabase();
const users: string[] = [];
const groups: string[] = [];
const answer = { text: "Первая версия", url: "" };
before(prepare);

after(async () => {
  try {
    if (groups.length) await pool.query("delete from groups where id = any($1::uuid[])", [groups]);
    if (users.length) await db.delete(user).where(inArray(user.id, users));
  } finally {
    await pool.end();
  }
});

async function account(name: string) {
  const id = randomUUID();
  await db.insert(user).values({ id, name, email: `${id}@example.com` });
  users.push(id);
  return id;
}

async function group(owner: string) {
  const { id } = await createGroup(db, owner, { name: "Тест курса", timezone: "UTC" });
  groups.push(id);
  return id;
}

async function setup() {
  const owner = await account("Преподаватель");
  const student = await account("Ученик");
  const other = await account("Другой ученик");
  const groupId = await group(owner);
  const invitation = await createInvite(db, owner, groupId);
  assert.ok(invitation);
  await joinGroup(db, student, invitation.token);
  await joinGroup(db, other, invitation.token);
  return { owner, student, other, groupId };
}

async function publish(owner: string, groupId: string, deadlineAt = new Date(Date.now() + 3600000)) {
  const assignment = await publishAssignment(db, owner, groupId, { title: "Задание", description: "Текст задания", deadlineAt });
  assert.ok(assignment);
  return assignment;
}

test("publishing, submission and grading are scoped to the actual group and the student's own journal", async () => {
  const { owner, student, other, groupId } = await setup();
  const outsider = await account("Преподаватель другой группы");
  await group(outsider);
  assert.equal(await publishAssignment(db, student, groupId, { title: "Нет", description: "Нет", deadlineAt: new Date() }), null);

  const assignment = await publish(owner, groupId);
  assert.equal(await assignmentDetails(db, outsider, assignment.id), null);
  assert.equal(await saveAnswer(db, owner, assignment.id, 0, answer), "forbidden");
  assert.equal(await saveAnswer(db, student, assignment.id, 0, answer), "saved");
  assert.equal(await saveAnswer(db, other, assignment.id, 0, { text: "Чужой ответ", url: "" }), "saved");

  const teacherView = await assignmentDetails(db, owner, assignment.id);
  assert.equal(teacherView?.role, "owner");
  assert.equal(teacherView.queue.length, 2);
  const submission = teacherView.queue.find(({ answer }) => answer.studentId === student)!.answer;
  assert.equal(await gradeAnswer(db, outsider, assignment.id, submission.id, 1, 4), "forbidden");
  assert.equal(await gradeAnswer(db, other, assignment.id, submission.id, 1, 4), "forbidden");
  const anotherAssignment = await publish(owner, groupId);
  assert.equal(await gradeAnswer(db, owner, anotherAssignment.id, submission.id, 1, 4), "conflict");
  assert.equal(await gradeAnswer(db, owner, assignment.id, submission.id, 1, 5), "saved");

  const view = await assignmentDetails(db, student, assignment.id);
  assert.equal(view?.role, "student");
  assert.equal(view.answer?.grade, 5);
  assert.equal(view.answer?.answerText, answer.text);
  assert.ok(!("queue" in view));
  const journal = await groupAssignments(db, student, groupId);
  const otherJournal = await groupAssignments(db, other, groupId);
  assert.equal(journal.find((row) => row.assignment.id === assignment.id)?.answer?.grade, 5);
  assert.equal(otherJournal.find((row) => row.assignment.id === assignment.id)?.answer?.grade, null);
  assert.deepEqual(await groupAssignments(db, outsider, groupId), []);
  assert.equal((await studentProgress(db, student)).find((row) => row.assignmentId === assignment.id)?.grade, 5);
  assert.equal((await studentProgress(db, other)).find((row) => row.assignmentId === assignment.id)?.grade, null);
  assert.deepEqual(await studentProgress(db, outsider), []);
});

test("concurrent submissions do not overwrite and grading uses the reviewed revision once", async () => {
  const { owner, student, groupId } = await setup();
  const { id } = await publish(owner, groupId);
  const results = await Promise.all([saveAnswer(db, student, id, 0, answer), saveAnswer(db, student, id, 0, answer)]);
  assert.deepEqual(results.sort(), ["conflict", "saved"]);
  const original = await assignmentDetails(db, student, id);
  assert.equal(original?.role, "student");
  assert.equal(original.answer?.revision, 1);
  const second = { text: "Вторая версия", url: "https://example.com/work" };
  const edits = await Promise.all([saveAnswer(db, student, id, 1, second), saveAnswer(db, student, id, 1, second)]);
  assert.deepEqual(edits.sort(), ["conflict", "saved"]);
  assert.equal(await gradeAnswer(db, owner, id, original.answer!.id, 1, 5), "conflict");
  assert.equal(await gradeAnswer(db, owner, id, original.answer!.id, 2, 5), "saved");
  assert.equal(await gradeAnswer(db, owner, id, original.answer!.id, 2, 4), "conflict");
  assert.equal(await saveAnswer(db, student, id, 2, answer), "conflict");
  const updated = await assignmentDetails(db, student, id);
  assert.equal(updated?.role, "student");
  assert.equal(updated.answer?.answerText, second.text);
  assert.equal(updated.answer?.gradedBy, owner);
});

test("closed deadlines and deadlines at enrollment are excluded from submissions", async () => {
  const { owner, student, groupId } = await setup();
  const beforeJoin = await publish(owner, groupId, new Date(0));
  assert.equal(await saveAnswer(db, student, beforeJoin.id, 0, answer), "closed");
  const recent = await publish(owner, groupId);
  assert.equal(await saveAnswer(db, student, recent.id, 0, answer), "saved");
  await pool.query("update assignments set deadline_at = clock_timestamp() where id = $1", [recent.id]);
  assert.equal(await saveAnswer(db, student, recent.id, 1, answer), "closed");

  const due = await publish(owner, groupId);
  await pool.query("update assignments set deadline_at = clock_timestamp() where id = $1", [due.id]);
  assert.equal(await saveAnswer(db, student, due.id, 0, answer), "closed");
  const rows = await groupAssignments(db, student, groupId);
  const row = rows.find(({ assignment }) => assignment.id === due.id)!;
  assert.equal(submissionStatus(row.assignment.deadlineAt, row.joinedAt, row.answer), "late");
});

test("dashboard shows ordered pending deadlines and only non-cancelled lessons for the learner's groups", async () => {
  const { owner, student, groupId } = await setup();
  const outsider = await account("Посторонний");
  const otherGroup = await group(outsider);
  const now = Date.now();
  const later = await publish(owner, groupId, new Date(now + 7200000));
  const soon = await publish(owner, groupId, new Date(now + 3600000));
  await publish(outsider, otherGroup);
  assert.deepEqual((await upcomingDeadlines(db, student)).map(({ id }) => id), [soon.id, later.id]);
  assert.deepEqual((await calendarDeadlines(db, student, soon.deadlineAt, later.deadlineAt)).map(({ id }) => id), [soon.id]);
  assert.deepEqual((await overdueDeadlines(db, student, soon.deadlineAt)).map(({ id }) => id), [soon.id]);
  await saveAnswer(db, student, soon.id, 0, answer);
  assert.deepEqual((await upcomingDeadlines(db, student)).map(({ id }) => id), [later.id]);
  assert.deepEqual(await calendarDeadlines(db, student, soon.deadlineAt, later.deadlineAt), []);
  assert.deepEqual(await overdueDeadlines(db, student, soon.deadlineAt), []);

  for (const [group, kind, cancelled] of [[groupId, "practice", false], [groupId, "lecture", false],
    [groupId, "practice", true], [otherGroup, "lecture", false]] as const) {
    await pool.query(`insert into lessons (group_id, title, kind, starts_at, ends_at, location, cancelled_at)
      values ($1, $2, $3, $4, $5, '101', $6)`, [group, kind, kind, new Date(now + 1000), new Date(now + 10000), cancelled ? new Date() : null]);
  }
  const found = await monthLessons(db, student, new Date(now), new Date(now + 12000));
  assert.deepEqual(found.map(({ lesson }) => lesson.kind).sort(), ["lecture", "practice"]);
});

test("teacher journal shows grades, pending reviews and debts without exposing another group's journal", async () => {
  const { owner, student, other, groupId } = await setup();
  const otherGroup = await group(other);
  const invite = await createInvite(db, other, otherGroup);
  assert.ok(invite);
  await joinGroup(db, owner, invite.token);
  assert.equal(await groupJournal(db, owner, otherGroup), null);

  const reviewed = await publish(owner, groupId);
  const overdue = await publish(owner, groupId);
  const beforeEnrollment = await publish(owner, groupId, new Date(0));
  assert.equal(await saveAnswer(db, student, reviewed.id, 0, answer), "saved");
  assert.equal(await saveAnswer(db, other, reviewed.id, 0, answer), "saved");
  const view = await assignmentDetails(db, student, reviewed.id);
  assert.equal(view?.role, "student");
  assert.equal(await gradeAnswer(db, owner, reviewed.id, view.answer!.id, 1, 5), "saved");

  const journal = await groupJournal(db, owner, groupId, new Date(overdue.deadlineAt.getTime() + 1));
  assert.ok(journal);
  assert.equal(journal.rows.length, 2);
  for (const row of journal.rows) {
    assert.equal(row.debts, 1);
    assert.equal(row.cells.find((cell) => cell.taskId === overdue.id)?.status, "late");
    assert.equal(row.cells.find((cell) => cell.taskId === beforeEnrollment.id)?.status, "unassigned");
  }
  const graded = journal.rows.find((row) => row.id === student)?.cells.find((cell) => cell.taskId === reviewed.id);
  assert.equal(graded?.answer?.id, view.answer!.id);
  assert.equal(graded?.answer?.grade, 5);
  assert.equal(journal.rows.find((row) => row.id === other)?.cells.find((cell) => cell.taskId === reviewed.id)?.status, "submitted");
  assert.equal(await groupJournal(db, student, groupId), null);
});

test("only the owning group can change a lesson, and cancellation persists across retries", async () => {
  const { owner, student, other, groupId } = await setup();
  const otherGroup = await group(other);
  const now = Date.now();
  const input = {
    title: "Лекция", kind: "lecture" as const, location: "Аудитория 1",
    startsAt: new Date(now + 10000), endsAt: new Date(now + 20000),
  };
  assert.equal(await createLesson(db, student, groupId, input), null);
  const lesson = await createLesson(db, owner, groupId, input);
  assert.ok(lesson);
  const interval = { startsAt: new Date(now + 30000), endsAt: new Date(now + 40000) };
  assert.equal(await moveLesson(db, other, otherGroup, lesson.id, input, interval), null);
  assert.equal(await cancelLesson(db, student, groupId, lesson.id, input), null);
  assert.equal(await cancelLesson(db, other, otherGroup, lesson.id, input), null);
  assert.equal((await moveLesson(db, owner, groupId, lesson.id, input, interval))?.startsAt.getTime(), interval.startsAt.getTime());
  assert.equal(await moveLesson(db, owner, groupId, lesson.id, input, { ...interval, endsAt: new Date(now + 50000) }), null);
  assert.equal(await cancelLesson(db, owner, groupId, lesson.id, input), null);
  assert.equal((await groupLessons(db, student, groupId))[0].startsAt.getTime(), interval.startsAt.getTime());
  assert.deepEqual(await groupLessons(db, owner, otherGroup), []);
  const cancelled = await cancelLesson(db, owner, groupId, lesson.id, interval);
  assert.ok(cancelled?.cancelledAt);
  assert.equal((await cancelLesson(db, owner, groupId, lesson.id, interval))?.cancelledAt?.getTime(), cancelled.cancelledAt.getTime());
  assert.equal(await moveLesson(db, owner, groupId, lesson.id, interval, input), null);
  assert.equal((await groupLessons(db, student, groupId))[0].cancelledAt?.getTime(), cancelled.cancelledAt.getTime());
  assert.deepEqual(await monthLessons(db, student, new Date(now), new Date(now + 50000)), []);
});

test("the month calendar includes an overnight lesson from the previous month", async () => {
  const { owner, student, groupId } = await setup();
  const monthStart = new Date("2026-04-01T00:00:00Z");
  const monthEnd = new Date("2026-05-01T00:00:00Z");
  const input = {
    title: "Лекция", kind: "lecture" as const, location: "Аудитория 1",
    startsAt: new Date("2026-03-31T23:00:00Z"), endsAt: new Date("2026-04-01T01:00:00Z"),
  };
  const overnight = await createLesson(db, owner, groupId, input);
  await createLesson(db, owner, groupId, { ...input, endsAt: monthStart });
  const calendar = await monthLessons(db, student, monthStart, monthEnd);
  assert.deepEqual(calendar.map(({ lesson }) => lesson.id), [overnight?.id]);
});

test("editing course content is owner-only and rejects stale drafts without affecting schedule or submissions", async () => {
  const { owner, student, groupId } = await setup();
  const anotherGroup = await group(owner);
  const assignment = await publish(owner, groupId);
  assert.equal(await saveAnswer(db, student, assignment.id, 0, answer), "saved");
  const before = await assignmentDetails(db, student, assignment.id);
  assert.equal(before?.role, "student");
  assert.ok(before.answer);
  assert.equal(await gradeAnswer(db, owner, assignment.id, before.answer.id, 1, 5), "saved");
  const original = { title: assignment.title, description: assignment.description };
  const revised = { title: "Уточнённое задание", description: "Обновлённая методичка" };
  assert.equal(await editAssignment(db, student, groupId, assignment.id, original, revised), null);
  assert.equal(await editAssignment(db, owner, anotherGroup, assignment.id, original, revised), null);
  assert.ok(await editAssignment(db, owner, groupId, assignment.id, original, revised));
  assert.equal(await editAssignment(db, owner, groupId, assignment.id, original, original), null);
  const after = await assignmentDetails(db, student, assignment.id);
  assert.equal(after?.role, "student");
  assert.deepEqual(after.assignment, { ...assignment, ...revised });
  assert.equal(after.answer?.answerText, answer.text);
  assert.equal(after.answer?.grade, 5);

  const lessonDetails = { title: "Практика", kind: "practice" as const, location: "101", meetingUrl: null };
  const endsAt = new Date(Date.now() - 3600000);
  const startsAt = new Date(endsAt.getTime() - 3600000);
  const lesson = await createLesson(db, owner, groupId, { ...lessonDetails, startsAt, endsAt });
  assert.ok(lesson);
  const movedRoom = { ...lessonDetails, title: "Практика по теме", location: "202" };
  assert.equal(await editLesson(db, student, groupId, lesson.id, lessonDetails, movedRoom), null);
  assert.equal(await editLesson(db, owner, anotherGroup, lesson.id, lessonDetails, movedRoom), null);
  assert.ok(await editLesson(db, owner, groupId, lesson.id, lessonDetails, movedRoom));
  assert.equal(await editLesson(db, owner, groupId, lesson.id, lessonDetails, lessonDetails), null);
  assert.deepEqual(await groupLessons(db, student, groupId), [{ ...lesson, ...movedRoom }]);
});
