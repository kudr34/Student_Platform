import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectDatabase } from "@student/core/db";

export function connectTestDatabase() {
  const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
  if (existsSync(envFile)) loadEnvFile(envFile);

  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== "/app_test") {
    throw new Error("TEST_DATABASE_URL must point to app_test.");
  }

  const { db, pool } = connectDatabase(url);

  async function prepare() {
    const { rows } = await pool.query<{ name: string }>("select current_database() as name");
    assert.equal(rows[0].name, "app_test");
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL("../core/src/db/migrations", import.meta.url)),
    });
  }

  return { db, pool, prepare };
}
