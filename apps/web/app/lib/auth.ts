import { createAuth } from "@student/core/auth";
import { connectDatabase } from "@student/core/db";

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (auth) return auth;

  const { DATABASE_URL, BETTER_AUTH_URL, BETTER_AUTH_SECRET } = process.env;
  if (!DATABASE_URL || !BETTER_AUTH_URL || !BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32) {
    throw new Error("Set DATABASE_URL, BETTER_AUTH_URL and BETTER_AUTH_SECRET (at least 32 characters).");
  }

  auth = createAuth(connectDatabase(DATABASE_URL).db, BETTER_AUTH_URL, BETTER_AUTH_SECRET);
  return auth;
}
