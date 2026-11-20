import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectDatabase } from "./index";

const envFile = fileURLToPath(new URL("../../../../.env", import.meta.url));
if (existsSync(envFile)) loadEnvFile(envFile);

const migrationsFolder = fileURLToPath(new URL("./migrations", import.meta.url));

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before migrating.");
  const { db, pool } = connectDatabase(process.env.DATABASE_URL);
  try {
    await migrate(db, { migrationsFolder });
  } finally {
    await pool.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
