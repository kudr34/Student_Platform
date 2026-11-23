import assert from "node:assert/strict";
import { test } from "node:test";
import { answerInput, assignmentInput, deadlineFromLocal, gradeInput, submissionStatus } from "@student/core/assignments/rules";
import { lessonInput, lessonInterval } from "@student/core/schedule/rules";
import { futureCourseTime } from "../../apps/web/app/lib/course-format";

test("answers accept text and HTTPS links, and grades use the integer scale", () => {
  assert.ok(answerInput.safeParse({ text: "Ответ", url: "" }).success);
  assert.ok(answerInput.safeParse({ text: "", url: "https://example.com/work" }).success);
  assert.ok(answerInput.safeParse({ text: "Ответ", url: "https://example.com/work" }).success);
  assert.equal(answerInput.safeParse({ text: " ", url: "" }).success, false);
  assert.equal(answerInput.safeParse({ text: "Ответ\0", url: "" }).success, false);
  assert.equal(answerInput.safeParse({ text: "", url: "http://example.com" }).success, false);
  assert.equal(answerInput.parse({ text: "", url: "HTTPS://EXAMPLE.COM/work" }).url, "https://example.com/work");
  assert.equal(gradeInput.parse("5"), 5);
  assert.equal(gradeInput.safeParse("4.5").success, false);
  assert.equal(gradeInput.safeParse("6").success, false);
});

test("a local deadline converts to UTC and rejects ambiguous or missing minutes", () => {
  assert.equal(deadlineFromLocal("2026-11-21T12:30", "Europe/Moscow")?.toISOString(), "2026-11-21T09:30:00.000Z");
  assert.equal(deadlineFromLocal("2026-03-29T02:30", "Europe/Berlin"), null);
  assert.equal(deadlineFromLocal("2026-10-25T02:30", "Europe/Berlin"), null);
  assert.equal(deadlineFromLocal("2026-11-21T12:30Z", "UTC"), null);
});

test("assignment title and description reject a null byte in a text field", () => {
  const assignment = { title: "Название", description: "Описание", deadline: "2026-11-21T12:30" };
  assert.equal(assignmentInput.safeParse({ ...assignment, title: "Наз\0вание" }).success, false);
  assert.equal(assignmentInput.safeParse({ ...assignment, description: "Опи\0сание" }).success, false);
});

test("course times must be later than now in the group's time zone", () => {
  const now = new Date("2026-11-21T09:30:00Z");
  assert.equal(futureCourseTime("2026-11-21T12:29", "Europe/Moscow", now), "past");
  assert.equal(futureCourseTime("2026-11-21T12:30", "Europe/Moscow", now), "past");
  assert.deepEqual(futureCourseTime("2026-11-21T12:31", "Europe/Moscow", now), new Date("2026-11-21T09:31:00Z"));
  assert.equal(futureCourseTime("2026-03-29T02:30", "Europe/Berlin", now), "invalid");
  assert.equal(futureCourseTime("2026-10-25T02:30", "Europe/Berlin", now), "invalid");
});

test("journal status respects enrollment, deadline and grade", () => {
  const joined = new Date(1000);
  const deadline = new Date(2000);
  assert.equal(submissionStatus(deadline, deadline, null, deadline), "unassigned");
  assert.equal(submissionStatus(deadline, joined, null, new Date(1999)), "pending");
  assert.equal(submissionStatus(deadline, joined, null, deadline), "late");
  assert.equal(submissionStatus(deadline, joined, { grade: null }, deadline), "submitted");
  assert.equal(submissionStatus(deadline, joined, { grade: 5 }, deadline), "graded");
});

test("lesson needs a location or an HTTPS link and an increasing local interval", () => {
  const lesson = {
    title: "Практика", kind: "practice", location: "Аудитория 1", meetingUrl: "",
    startsAt: "2026-11-21T12:00", endsAt: "2026-11-21T13:00",
  };
  assert.ok(lessonInput.safeParse(lesson).success);
  assert.ok(lessonInput.safeParse({ ...lesson, location: "", meetingUrl: "https://example.com/class" }).success);
  assert.equal(lessonInput.safeParse({ ...lesson, location: "" }).success, false);
  assert.equal(lessonInput.safeParse({ ...lesson, title: "Пра\0ктика" }).success, false);
  assert.equal(lessonInput.safeParse({ ...lesson, location: "Ауд\0итория" }).success, false);
  assert.equal(lessonInput.safeParse({ ...lesson, meetingUrl: "http://example.com/class" }).success, false);
  assert.equal(lessonInput.parse({ ...lesson, meetingUrl: "HTTPS://EXAMPLE.COM/class" }).meetingUrl, "https://example.com/class");
  assert.equal(lessonInterval(lesson, "Europe/Moscow")?.startsAt.toISOString(), "2026-11-21T09:00:00.000Z");
  assert.equal(lessonInterval({ ...lesson, endsAt: lesson.startsAt }, "Europe/Moscow"), null);
  assert.equal(lessonInterval({ ...lesson, endsAt: "2026-11-21T11:59" }, "Europe/Moscow"), null);
});
