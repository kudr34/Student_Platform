import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";
import nextEnv from "@next/env";
import { connectDatabase } from "@student/core/db";

const runFile = promisify(execFile);
nextEnv.loadEnvConfig(process.cwd(), true);
const envFile = resolve(process.cwd(), "../../.env");
if (existsSync(envFile)) loadEnvFile(envFile);

async function waitForDatabase() {
  const { DATABASE_URL } = process.env;
  if (!DATABASE_URL) throw new Error("Set DATABASE_URL before starting the dev server.");

  const starter = resolve(process.cwd(), "../../.env.postgres/start");
  const url = URL.parse(DATABASE_URL);
  const host = url?.searchParams.get("host") || url?.hostname;
  const port = url?.searchParams.get("port") || url?.port || process.env.PGPORT || "5432";
  let shouldStartLocal = process.platform === "linux" && (host === "127.0.0.1" || host === "localhost")
    && port === "5432" && existsSync(starter);

  const { pool } = connectDatabase(DATABASE_URL);
  const deadline = performance.now() + 30_000;
  console.info("Waiting for PostgreSQL to accept connections...");

  try {
    for (;;) {
      try {
        const client = await pool.connect();
        client.release();
        return;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ECONNREFUSED" && shouldStartLocal) {
          shouldStartLocal = false;
          console.info("Starting local PostgreSQL...");
          await runFile(starter).catch(() => {
            console.warn("Could not start local PostgreSQL. Check .env.postgres/postgres.log.");
          });
          continue;
        }
        if (code === "28P01" || code === "28000" || code === "3D000" || code === "ERR_INVALID_URL") {
          throw new Error(`PostgreSQL connection configuration failed (${code}). Check DATABASE_URL.`);
        }
        if (performance.now() >= deadline) {
          const detail = code ? ` (${code})` : "";
          throw new Error(`PostgreSQL is unavailable${detail}. Start it and check DATABASE_URL.`);
        }
        await setTimeout(1_000);
      }
    }
  } finally {
    await pool.end();
  }
}

await waitForDatabase().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
