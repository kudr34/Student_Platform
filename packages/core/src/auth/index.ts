import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth/minimal";
import { APIError, createAuthMiddleware } from "better-auth/api";
import * as schema from "../db/auth-schema";
import type { connectDatabase } from "../db";
import { maxPasswordLength, minPasswordLength, signInSchema, signUpSchema } from "./validation";

export function createAuth(db: ReturnType<typeof connectDatabase>["db"], baseURL: string, secret: string) {
  return betterAuth({
    baseURL,
    secret,
    logger: {
      level: "warn",
      log(level) {
        // Better Auth may include query parameters and request data in log arguments.
        if (level === "error") console.error("Authentication error. Check auth configuration and database health.");
        if (level === "warn") console.warn("Authentication warning.");
      },
    },
    // Return known API errors through Better Auth and let the route catch unexpected failures.
    onAPIError: { throw: true },
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength,
      maxPasswordLength,
    },
    hooks: {
      before: createAuthMiddleware(async (context) => {
        if (context.path !== "/sign-up/email" && context.path !== "/sign-in/email") return;
        const rules = context.path === "/sign-up/email" ? signUpSchema : signInSchema;
        const parsed = rules.safeParse(context.body);
        if (!parsed.success) {
          throw new APIError("BAD_REQUEST", {
            code: "INVALID_AUTH_FIELDS",
            message: parsed.error.issues[0].message,
          });
        }
        return { context: { body: { ...context.body, ...parsed.data } } };
      }),
    },
  });
}
