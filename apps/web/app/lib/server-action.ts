import { unstable_rethrow } from "next/navigation";
import { sessionExpired } from "./form-feedback";
import { ActionSessionExpired } from "./session";

export async function runServerAction<Result>(run: () => Promise<Result>, failure: string) {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ActionSessionExpired) return sessionExpired;
    console.error("A server action failed. Check application configuration and database health.");
    return failure;
  }
}
