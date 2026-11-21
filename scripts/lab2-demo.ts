import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createAuth } from "@student/core/auth";
import { assignmentDetails, gradeAnswer, publishAssignment, saveAnswer } from "@student/core/assignments";
import { connectDatabase } from "@student/core/db";
import { createGroup, createInvite, joinGroup } from "@student/core/groups";
import { createLesson } from "@student/core/schedule";

const appTest = process.argv[2] === "--test";
const database = appTest ? "app_test" : "app";
const connection = process.env[appTest ? "TEST_DATABASE_URL" : "DATABASE_URL"];
assert.ok(connection, "Configure the database URL in .env.");
const url = new URL(connection);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && url.pathname === `/${database}`,
  `Demo can only seed the local ${database} database.`);

const { db, pool } = connectDatabase(connection);
const groupIds: string[] = [];
const accountIds: string[] = [];
const code = randomBytes(4).toString("hex");
const password = randomBytes(16).toString("base64url");
const timezone = "Europe/Moscow";
const oneHour = 3600000;

async function main() {
  assert.equal((await pool.query("select current_database() as name")).rows[0].name, database);
  const auth = createAuth(db, "http://localhost:3000", randomBytes(32).toString("base64url"));

  async function account(key: string, name: string) {
    const email = `lab2-${key}-${code}@example.com`;
    const { user } = await auth.api.signUpEmail({ body: { email, name, password } });
    accountIds.push(user.id);
    return { id: user.id, email };
  }

  const owner = await account("owner", "Мария Преподаватель");
  const student1 = await account("student1", "Анна Ученик");
  const student2 = await account("student2", "Илья Ученик");
  const a = await createGroup(db, owner.id, { name: `Лабораторная № 2 · Группа А · ${code}`, timezone });
  groupIds.push(a.id);
  const b = await createGroup(db, student1.id, { name: `Лабораторная № 2 · Группа Б · ${code}`, timezone });
  groupIds.push(b.id);

  const inviteA = await createInvite(db, owner.id, a.id);
  const inviteB = await createInvite(db, student1.id, b.id);
  assert.ok(inviteA && inviteB);
  for (const student of [student1, student2]) assert.equal(await joinGroup(db, student.id, inviteA.token), a.id);
  assert.equal(await joinGroup(db, owner.id, inviteB.token), b.id);

  const now = Date.now();
  await pool.query("update memberships set joined_at = $1 where group_id = $2 and user_id = any($3::text[])",
    [new Date(now - 48 * oneHour), a.id, [student1.id, student2.id]]);
  const task = await publishAssignment(db, owner.id, a.id, {
    title: "Отчёт о практической работе", description: "Приложите ссылку на отчёт или опишите результат.",
    deadlineAt: new Date(now + 72 * oneHour),
  });
  const overdue = await publishAssignment(db, owner.id, a.id, {
    title: "Ответы на контрольные вопросы", description: "Перечислите три основных результата работы.",
    deadlineAt: new Date(now - oneHour),
  });
  const taskB = await publishAssignment(db, student1.id, b.id, {
    title: "Задание группы Б", description: "Опишите, как вы проверили работу приложения.",
    deadlineAt: new Date(now + 96 * oneHour),
  });
  assert.ok(task && overdue && taskB);
  assert.equal(await saveAnswer(db, student1.id, task.id, 0, { text: "Отчёт подготовлен. Проверены вход, приглашение и сдача.", url: "" }), "saved");
  assert.equal(await saveAnswer(db, student2.id, task.id, 0, { text: "Работа выполнена. Ожидаю проверки.", url: "" }), "saved");

  const first = await assignmentDetails(db, student1.id, task.id);
  assert.ok(first?.role === "student" && first.answer);
  assert.equal(await gradeAnswer(db, owner.id, task.id, first.answer.id, first.answer.revision, 5), "saved");

  for (const [kind, title, offset] of [["practice", "Практикум по проекту", 3], ["lecture", "Подготовка к защите", 24]] as const) {
    assert.ok(await createLesson(db, owner.id, a.id, {
      kind, title, location: "Аудитория 101",
      startsAt: new Date(now + offset * oneHour), endsAt: new Date(now + (offset + 1) * oneHour),
    }));
  }

  console.log(JSON.stringify({ code, password, owner, student1, student2, groupA: a.id, groupB: b.id, task: task.id, taskB: taskB.id }, null, 2));
}

void main().catch(async (error: unknown) => {
  console.error(error);
  process.exitCode = 1;
  if (groupIds.length) await pool.query("delete from groups where id = any($1::uuid[])", [groupIds]);
  if (accountIds.length) await pool.query('delete from "user" where id = any($1::text[])', [accountIds]);
}).finally(() => pool.end());
