import { and, asc, desc, eq, exists, gt, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { connectDatabase } from "../db";
import { user } from "../db/auth-schema";
import { assignments, submissions } from "../db/course-schema";
import { groups, memberships } from "../db/group-schema";
import { getGroup } from "../groups";
import { submissionStatus } from "./rules";

type Db = ReturnType<typeof connectDatabase>["db"];

function assignmentMembership(db: Pick<Db, "select">, userId: string, assignmentId: string) {
  return db.select({
    assignment: assignments,
    role: memberships.role,
    joinedAt: memberships.joinedAt,
    timezone: groups.timezone,
  }).from(assignments)
    .innerJoin(groups, eq(groups.id, assignments.groupId))
    .innerJoin(memberships, and(eq(memberships.groupId, groups.id), eq(memberships.userId, userId)))
    .where(eq(assignments.id, assignmentId));
}

export type AssignmentContent = Pick<typeof assignments.$inferSelect, "title" | "description">;

export async function publishAssignment(db: Db, userId: string, groupId: string, input: AssignmentContent & { deadlineAt: Date }) {
  const [owner] = await db.select({ role: memberships.role }).from(memberships)
    .where(and(eq(memberships.groupId, groupId), eq(memberships.userId, userId), eq(memberships.role, "owner")));
  if (!owner) return null;
  const [assignment] = await db.insert(assignments).values({ ...input, groupId }).returning();
  return assignment;
}

export async function editAssignment(db: Db, userId: string, groupId: string, assignmentId: string, expected: AssignmentContent, input: AssignmentContent) {
  const owner = db.select({ userId: memberships.userId }).from(memberships)
    .where(and(eq(memberships.groupId, groupId), eq(memberships.userId, userId), eq(memberships.role, "owner")));
  const [assignment] = await db.update(assignments).set(input).where(and(
    eq(assignments.id, assignmentId), eq(assignments.groupId, groupId),
    eq(assignments.title, expected.title), eq(assignments.description, expected.description),
    exists(owner),
  )).returning({ id: assignments.id });
  return assignment ?? null;
}

export function groupAssignments(db: Db, userId: string, groupId: string) {
  return db.select({ assignment: assignments, joinedAt: memberships.joinedAt, answer: { id: submissions.id, grade: submissions.grade } })
    .from(assignments)
    .innerJoin(memberships, and(eq(memberships.groupId, assignments.groupId), eq(memberships.userId, userId)))
    .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, userId)))
    .where(eq(assignments.groupId, groupId))
    .orderBy(asc(assignments.deadlineAt));
}

export async function groupJournal(db: Db, userId: string, groupId: string, now = new Date()) {
  if ((await getGroup(db, userId, groupId))?.role !== "owner") return null;
  const [tasks, students, answers] = await Promise.all([
    db.select({ id: assignments.id, title: assignments.title, deadlineAt: assignments.deadlineAt })
      .from(assignments).where(eq(assignments.groupId, groupId)).orderBy(asc(assignments.deadlineAt), asc(assignments.id)),
    db.select({ id: user.id, name: user.name, joinedAt: memberships.joinedAt }).from(memberships)
      .innerJoin(user, eq(user.id, memberships.userId))
      .where(and(eq(memberships.groupId, groupId), eq(memberships.role, "student"))).orderBy(asc(user.name), asc(user.id)),
    db.select({ id: submissions.id, studentId: submissions.studentId, assignmentId: submissions.assignmentId, grade: submissions.grade })
      .from(submissions).innerJoin(assignments, eq(assignments.id, submissions.assignmentId))
      .where(eq(assignments.groupId, groupId)),
  ]);
  const byStudentAndTask = new Map(answers.map((answer) => [`${answer.studentId}/${answer.assignmentId}`, answer]));
  const rows = students.map((student) => {
    const cells = tasks.map((task) => {
      const answer = byStudentAndTask.get(`${student.id}/${task.id}`) ?? null;
      return { taskId: task.id, answer, status: submissionStatus(task.deadlineAt, student.joinedAt, answer, now) };
    });
    return { ...student, cells, debts: cells.filter((cell) => cell.status === "late").length };
  });
  return { tasks, rows };
}

function memberDeadlines(db: Db, userId: string) {
  return db.select({ id: assignments.id, title: assignments.title, deadlineAt: assignments.deadlineAt, group: groups.name, timezone: groups.timezone })
    .from(assignments)
    .innerJoin(groups, eq(groups.id, assignments.groupId))
    .innerJoin(memberships, and(eq(memberships.groupId, groups.id), eq(memberships.userId, userId)))
    .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, userId)));
}

function visibleDeadline() {
  return or(eq(memberships.role, "owner"), and(gt(assignments.deadlineAt, memberships.joinedAt), isNull(submissions.id)));
}

export function upcomingDeadlines(db: Db, userId: string, now = new Date()) {
  return memberDeadlines(db, userId)
    .where(and(gt(assignments.deadlineAt, now), visibleDeadline()))
    .orderBy(asc(assignments.deadlineAt))
    .limit(10);
}

export function calendarDeadlines(db: Db, userId: string, start: Date, end: Date) {
  return memberDeadlines(db, userId)
    .where(and(gte(assignments.deadlineAt, start), lt(assignments.deadlineAt, end), visibleDeadline()))
    .orderBy(asc(assignments.deadlineAt));
}

export function overdueDeadlines(db: Db, userId: string, now: Date) {
  return memberDeadlines(db, userId)
    .where(and(
      eq(memberships.role, "student"),
      gt(assignments.deadlineAt, memberships.joinedAt),
      lte(assignments.deadlineAt, now),
      isNull(submissions.id),
    ))
    .orderBy(desc(assignments.deadlineAt))
    .limit(3);
}

export function studentProgress(db: Db, userId: string) {
  return db.select({
    groupId: groups.id,
    groupName: groups.name,
    assignmentId: assignments.id,
    assignmentTitle: assignments.title,
    answerId: submissions.id,
    grade: submissions.grade,
  }).from(memberships)
    .innerJoin(groups, eq(groups.id, memberships.groupId))
    .leftJoin(assignments, and(eq(assignments.groupId, groups.id), gt(assignments.deadlineAt, memberships.joinedAt)))
    .leftJoin(submissions, and(eq(submissions.assignmentId, assignments.id), eq(submissions.studentId, userId)))
    .where(and(eq(memberships.userId, userId), eq(memberships.role, "student")))
    .orderBy(asc(groups.name), asc(assignments.deadlineAt));
}

export async function assignmentDetails(db: Db, userId: string, assignmentId: string) {
  const [access] = await assignmentMembership(db, userId, assignmentId);
  if (!access) return null;

  if (access.role === "owner") {
    const queue = await db.select({ answer: submissions, student: user.name }).from(submissions)
      .innerJoin(user, eq(user.id, submissions.studentId))
      .where(eq(submissions.assignmentId, assignmentId))
      .orderBy(asc(submissions.submittedAt));
    return { ...access, role: "owner" as const, queue };
  }

  const [answer] = await db.select().from(submissions)
    .where(and(eq(submissions.assignmentId, assignmentId), eq(submissions.studentId, userId)));
  return { ...access, role: "student" as const, answer: answer ?? null };
}

export function saveAnswer(db: Db, userId: string, assignmentId: string, revision: number, data: { text: string; url: string }) {
  return db.transaction(async (tx) => {
    // Check the deadline after waiting for any concurrent submission or grade.
    const [access] = await assignmentMembership(tx, userId, assignmentId).for("update", { of: assignments });
    if (access?.role !== "student") return "forbidden";
    const open = sql<boolean>`exists (
      select 1 from assignments a join memberships m on m.group_id = a.group_id
      where a.id = ${assignmentId}::uuid and m.user_id = ${userId} and m.role = 'student'
        and a.deadline_at > m.joined_at and a.deadline_at > clock_timestamp()
    )`;

    const answerText = data.text || null;
    const answerUrl = data.url || null;
    if (revision === 0) {
      const inserted = await tx.execute(sql`
        insert into submissions (assignment_id, student_id, answer_text, answer_url, submitted_at, updated_at)
        select ${assignmentId}::uuid, ${userId}, ${answerText}, ${answerUrl}, clock_timestamp(), clock_timestamp()
        where ${open}
        on conflict (assignment_id, student_id) do nothing returning id
      `);
      if (inserted.rowCount) return "saved";
    } else {
      const [updated] = await tx.update(submissions).set({
        answerText, answerUrl, updatedAt: sql`clock_timestamp()`, revision: sql`${submissions.revision} + 1`,
      }).where(and(
        eq(submissions.assignmentId, assignmentId), eq(submissions.studentId, userId),
        eq(submissions.revision, revision), isNull(submissions.grade),
        open,
      )).returning({ id: submissions.id });
      if (updated) return "saved";
    }
    const { rows } = await tx.execute<{ open: boolean }>(sql`select ${open} as open`);
    return rows[0].open ? "conflict" : "closed";
  });
}

export function gradeAnswer(db: Db, userId: string, assignmentId: string, submissionId: string, revision: number, grade: number) {
  return db.transaction(async (tx) => {
    const [access] = await assignmentMembership(tx, userId, assignmentId).for("update", { of: assignments });
    if (access?.role !== "owner") return "forbidden";
    const [updated] = await tx.update(submissions).set({ grade, gradedBy: userId, gradedAt: sql`clock_timestamp()` })
      .where(and(
        eq(submissions.assignmentId, assignmentId), eq(submissions.id, submissionId),
        eq(submissions.revision, revision), isNull(submissions.grade),
      )).returning({ id: submissions.id });
    return updated ? "saved" : "conflict";
  });
}
