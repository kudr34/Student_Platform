import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./auth-schema";

export function connectDatabase(connectionString: string) {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5_000 });
  pool.on("error", () => console.error("An idle database connection failed. Check database health."));
  return { pool, db: drizzle(pool, { schema }) };
}
export { user } from "./auth-schema";
