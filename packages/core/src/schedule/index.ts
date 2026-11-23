import { and, asc, eq, exists, gt, isNull, lt, sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { lessons } from "../db/course-schema";
import { groups, memberships } from "../db/group-schema";

type Db = ReturnType<typeof connectDatabase>["db"];
type Interval = { startsAt: Date; endsAt: Date };
export type LessonDetails = Pick<typeof lessons.$inferSelect, "title" | "kind" | "location" | "meetingUrl">;
type NewLesson = Interval & Pick<typeof lessons.$inferInsert, keyof LessonDetails>;

export function monthLessons(db: Db, userId: string, start: Date, end: Date) {
  return db.select({ lesson: lessons, group: groups.name, timezone: groups.timezone })
    .from(lessons)
    .innerJoin(groups, eq(groups.id, lessons.groupId))
    .innerJoin(memberships, and(eq(memberships.groupId, groups.id), eq(memberships.userId, userId)))
    .where(and(gt(lessons.endsAt, start), lt(lessons.startsAt, end), isNull(lessons.cancelledAt)))
    .orderBy(asc(lessons.startsAt));
}

export async function groupLessons(db: Db, userId: string, groupId: string) {
  const rows = await db.select({ lesson: lessons }).from(lessons)
    .innerJoin(memberships, and(eq(memberships.groupId, lessons.groupId), eq(memberships.userId, userId)))
    .where(eq(lessons.groupId, groupId)).orderBy(asc(lessons.startsAt));
  return rows.map(({ lesson }) => lesson);
}

function ownerMembership(db: Db, userId: string, groupId: string) {
  return db.select({ userId: memberships.userId }).from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.groupId, groupId), eq(memberships.role, "owner")));
}

export async function createLesson(db: Db, userId: string, groupId: string, input: NewLesson) {
  const [owner] = await ownerMembership(db, userId, groupId);
  if (!owner) return null;
  const [lesson] = await db.insert(lessons).values({ ...input, groupId }).returning();
  return lesson;
}

export async function editLesson(db: Db, userId: string, groupId: string, lessonId: string, expected: LessonDetails, input: LessonDetails) {
  const [lesson] = await db.update(lessons).set(input).where(and(
    eq(lessons.id, lessonId), eq(lessons.groupId, groupId),
    eq(lessons.title, expected.title), eq(lessons.kind, expected.kind),
    sql`${lessons.location} is not distinct from ${expected.location}`,
    sql`${lessons.meetingUrl} is not distinct from ${expected.meetingUrl}`,
    exists(ownerMembership(db, userId, groupId)),
  )).returning({ id: lessons.id });
  return lesson ?? null;
}

function currentLesson(db: Db, userId: string, groupId: string, lessonId: string, expected: Interval) {
  return and(
    eq(lessons.id, lessonId),
    eq(lessons.groupId, groupId),
    eq(lessons.startsAt, expected.startsAt),
    eq(lessons.endsAt, expected.endsAt),
    exists(ownerMembership(db, userId, groupId)),
  );
}

export async function moveLesson(db: Db, userId: string, groupId: string, lessonId: string, expected: Interval, interval: Interval) {
  const [lesson] = await db.update(lessons).set(interval)
    .where(and(currentLesson(db, userId, groupId, lessonId, expected), isNull(lessons.cancelledAt))).returning();
  return lesson ?? null;
}

export async function cancelLesson(db: Db, userId: string, groupId: string, lessonId: string, expected: Interval) {
  const [lesson] = await db.update(lessons).set({ cancelledAt: sql`coalesce(${lessons.cancelledAt}, clock_timestamp())` })
    .where(currentLesson(db, userId, groupId, lessonId, expected))
    .returning();
  return lesson ?? null;
}
