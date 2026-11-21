import { sql } from "drizzle-orm";
import { check, index, integer, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { groups } from "./group-schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });
const groupId = () => uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" });

export const lessonKind = pgEnum("lesson_kind", ["practice", "lecture"]);
export const lessons = pgTable("lessons", {
  id: uuid("id").defaultRandom().primaryKey(),
  groupId: groupId(),
  title: text("title").notNull(),
  kind: lessonKind("kind").notNull(),
  startsAt: moment("starts_at").notNull(),
  endsAt: moment("ends_at").notNull(),
  location: text("location"),
  meetingUrl: text("meeting_url"),
  cancelledAt: moment("cancelled_at"),
}, (t) => [
  index("lessons_group_starts_idx").on(t.groupId, t.startsAt),
  check("lessons_positive_duration", sql`${t.endsAt} > ${t.startsAt}`),
  check("lessons_location_or_url", sql`coalesce(length(btrim(${t.location})) > 0, false) or ${t.meetingUrl} is not null`),
  check("lessons_https", sql`${t.meetingUrl} is null or ${t.meetingUrl} like 'https://_%'`),
]);

export const assignments = pgTable("assignments", {
  id: uuid("id").defaultRandom().primaryKey(),
  groupId: groupId(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  deadlineAt: moment("deadline_at").notNull(),
  createdAt: moment("created_at").defaultNow().notNull(),
}, (t) => [index("assignments_group_deadline_idx").on(t.groupId, t.deadlineAt)]);

export const submissions = pgTable("submissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  assignmentId: uuid("assignment_id").notNull().references(() => assignments.id, { onDelete: "cascade" }),
  studentId: text("student_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  answerText: text("answer_text"),
  answerUrl: text("answer_url"),
  submittedAt: moment("submitted_at").defaultNow().notNull(),
  updatedAt: moment("updated_at").defaultNow().notNull(),
  revision: integer("revision").default(1).notNull(),
  grade: integer("grade"),
  gradedBy: text("graded_by").references(() => user.id),
  gradedAt: moment("graded_at"),
}, (t) => [
  unique("submissions_assignment_student_unique").on(t.assignmentId, t.studentId),
  check("submissions_has_answer", sql`coalesce(length(btrim(${t.answerText})) > 0, false) or ${t.answerUrl} is not null`),
  check("submissions_https", sql`${t.answerUrl} is null or ${t.answerUrl} like 'https://_%'`),
  check("submissions_grade_range", sql`${t.grade} between 1 and 5`),
  check("submissions_grade_complete", sql`(${t.grade} is null) = (${t.gradedBy} is null) and (${t.grade} is null) = (${t.gradedAt} is null)`),
  check("submissions_positive_revision", sql`${t.revision} >= 1`),
]);
