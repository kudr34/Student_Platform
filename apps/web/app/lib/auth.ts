import { createAuth } from "@student/core/auth";
import { connectDatabase } from "@student/core/db";
import { unstable_rethrow } from "next/navigation";

let database: ReturnType<typeof connectDatabase>["db"] | undefined;
let auth: ReturnType<typeof createAuth> | undefined;

export function getDb() {
  if (database) return database;
  const { DATABASE_URL } = process.env;
  if (!DATABASE_URL) throw new Error("Set DATABASE_URL.");
  database = connectDatabase(DATABASE_URL).db;
  return database;
}

export async function readFromDatabase<Result>(read: (db: ReturnType<typeof getDb>) => Promise<Result>) {
  try {
    return await read(getDb());
  } catch (error) {
    unstable_rethrow(error);
    throw new Error("Unable to read application data.");
  }
}

export function getAuth() {
  if (auth) return auth;

  const { BETTER_AUTH_URL, BETTER_AUTH_SECRET } = process.env;
  if (!BETTER_AUTH_URL || !BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32) {
    throw new Error("Set BETTER_AUTH_URL and BETTER_AUTH_SECRET (at least 32 characters).");
  }

  auth = createAuth(getDb(), BETTER_AUTH_URL, BETTER_AUTH_SECRET);
  return auth;
}
