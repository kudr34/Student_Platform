import assert from "node:assert/strict";
import { test } from "node:test";
import { answerInput, deadlineFromLocal, gradeInput, submissionStatus } from "@student/core/assignments/rules";
import { lessonInput, lessonInterval } from "@student/core/schedule/rules";

test("answers accept text and HTTPS links, and grades use the integer scale", () => {
  assert.ok(answerInput.safeParse({ text: "Ответ", url: "" }).success);
  assert.ok(answerInput.safeParse({ text: "", url: "https://example.com/work" }).success);
  assert.ok(answerInput.safeParse({ text: "Ответ", url: "https://example.com/work" }).success);
  assert.equal(answerInput.safeParse({ text: " ", url: "" }).success, false);
  assert.equal(answerInput.safeParse({ text: "", url: "http://example.com" }).success, false);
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
  assert.equal(lessonInput.safeParse({ ...lesson, meetingUrl: "http://example.com/class" }).success, false);
  assert.equal(lessonInterval(lesson, "Europe/Moscow")?.startsAt.toISOString(), "2026-11-21T09:00:00.000Z");
  assert.equal(lessonInterval({ ...lesson, endsAt: lesson.startsAt }, "Europe/Moscow"), null);
  assert.equal(lessonInterval({ ...lesson, endsAt: "2026-11-21T11:59" }, "Europe/Moscow"), null);
});
