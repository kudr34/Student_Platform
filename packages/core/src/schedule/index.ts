import { and, asc, eq, exists, gte, isNull, lt, sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { lessons } from "../db/course-schema";
import { groups, memberships } from "../db/group-schema";

type Db = ReturnType<typeof connectDatabase>["db"];
type Interval = { startsAt: Date; endsAt: Date };
type NewLesson = Interval & Pick<typeof lessons.$inferInsert, "title" | "kind" | "location" | "meetingUrl">;

export function monthLessons(db: Db, userId: string, start: Date, end: Date) {
  return db.select({ lesson: lessons, group: groups.name, timezone: groups.timezone })
    .from(lessons)
    .innerJoin(groups, eq(groups.id, lessons.groupId))
    .innerJoin(memberships, and(eq(memberships.groupId, groups.id), eq(memberships.userId, userId)))
    .where(and(gte(lessons.startsAt, start), lt(lessons.startsAt, end), isNull(lessons.cancelledAt)))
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

export async function moveLesson(db: Db, userId: string, groupId: string, lessonId: string, interval: Interval) {
  const [lesson] = await db.update(lessons).set(interval).where(and(
    eq(lessons.id, lessonId),
    eq(lessons.groupId, groupId),
    isNull(lessons.cancelledAt),
    exists(ownerMembership(db, userId, groupId)),
  )).returning();
  return lesson ?? null;
}

export async function cancelLesson(db: Db, userId: string, groupId: string, lessonId: string) {
  const [lesson] = await db.update(lessons).set({ cancelledAt: sql`coalesce(${lessons.cancelledAt}, clock_timestamp())` })
    .where(and(eq(lessons.id, lessonId), eq(lessons.groupId, groupId), exists(ownerMembership(db, userId, groupId))))
    .returning();
  return lesson ?? null;
}
