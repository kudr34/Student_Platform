import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { eq, inArray } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createAuth } from "@student/core/auth";
import { connectDatabase, user } from "@student/core/db";

const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) loadEnvFile(envFile);

const url = process.env.TEST_DATABASE_URL;
if (!url || new URL(url).pathname !== "/app_test") {
  throw new Error("TEST_DATABASE_URL must point to app_test.");
}

const { db, pool } = connectDatabase(url);
const baseURL = "http://localhost:3000";
const auth = createAuth(db, baseURL, randomUUID() + randomUUID());
const emails: string[] = [];
let connectedToTestDatabase = false;

before(async () => {
  const { rows } = await pool.query<{ name: string }>("select current_database() as name");
  assert.equal(rows[0].name, "app_test");
  connectedToTestDatabase = true;
  await migrate(db, {
    migrationsFolder: fileURLToPath(new URL("../core/src/db/migrations", import.meta.url)),
  });
});

after(async () => {
  try {
    if (connectedToTestDatabase && emails.length) {
      await db.delete(user).where(inArray(user.email, emails));
    }
  } finally {
    await pool.end();
  }
});

function credentials() {
  const email = `lab2-${randomUUID()}@example.com`;
  emails.push(email);
  return { name: "Тестовый ученик", email, password: "example-password123" };
}

function request(path: string, body?: object, cookie?: string) {
  const headers = new Headers({ Origin: baseURL });
  if (cookie) headers.set("Cookie", cookie);
  if (body) headers.set("Content-Type", "application/json");
  return auth.handler(new Request(`${baseURL}/api/auth/${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  }));
}

function sessionCookie(response: Response) {
  const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
  assert.ok(cookies.some((cookie) => cookie.startsWith("better-auth.session_token=")));
  return cookies.join("; ");
}

test("registration persists the name and email and starts a session", async () => {
  const data = credentials();
  const response = await request("sign-up/email", data);
  assert.equal(response.status, 200);
  sessionCookie(response);
  const [stored] = await db.select().from(user).where(eq(user.email, data.email));
  assert.equal(stored?.name, data.name);
});

test("duplicate email is refused and preserves the original account", async () => {
  const data = credentials();
  assert.equal((await request("sign-up/email", data)).status, 200);
  const response = await request("sign-up/email", {
    ...data, name: "Другое имя", email: data.email.toUpperCase(),
  });
  assert.equal(response.status, 422);
  assert.equal((await response.json()).code, "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL");
  const users = await db.select().from(user).where(eq(user.email, data.email));
  assert.deepEqual(users.map((row) => row.name), [data.name]);
});

test("correct password creates a usable session", async () => {
  const { email, password, name } = credentials();
  assert.equal((await request("sign-up/email", { email, password, name })).status, 200);
  const response = await request("sign-in/email", { email, password });
  assert.equal(response.status, 200);
  const session = await request("get-session", undefined, sessionCookie(response));
  assert.equal((await session.json()).user.email, email);
});

test("incorrect password is rejected without a session cookie", async () => {
  const data = credentials();
  assert.equal((await request("sign-up/email", data)).status, 200);
  const response = await request("sign-in/email", { email: data.email, password: "wrong-password" });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "INVALID_EMAIL_OR_PASSWORD");
  assert.deepEqual(response.headers.getSetCookie(), []);
});

test("sign-out revokes the session on the server", async () => {
  const response = await request("sign-up/email", credentials());
  assert.equal(response.status, 200);
  const cookie = sessionCookie(response);
  assert.equal((await request("sign-out", {}, cookie)).status, 200);
  const session = await request("get-session", undefined, cookie);
  assert.equal(await session.json(), null);
});
