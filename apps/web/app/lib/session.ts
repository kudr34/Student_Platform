import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { getAuth } from "./auth";

export async function currentUser() {
  try {
    const requestHeaders = await headers();
    return (await getAuth().api.getSession({ headers: requestHeaders }))?.user;
  } catch (error) {
    unstable_rethrow(error);
    throw new Error("Unable to read the authentication session.");
  }
}

export class ActionSessionExpired extends Error {}

export async function requireActionUser() {
  const user = await currentUser();
  if (!user) throw new ActionSessionExpired();
  return user;
}

export async function requireUser(returnTo?: string) {
  const user = await currentUser();
  if (!user) redirect(returnTo ? `/sign-in?next=${encodeURIComponent(returnTo)}` : "/sign-in");
  return user;
}
