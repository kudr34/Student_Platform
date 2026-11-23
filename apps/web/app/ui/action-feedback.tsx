import Link from "next/link";
import { sessionExpired } from "../lib/form-feedback";

export function ActionFeedback({ message, status = false, returnTo }: {
  message: string; status?: boolean; returnTo?: string;
}) {
  if (!message) return null;
  return <p role={status ? "status" : "alert"}>
    {message} {message === sessionExpired && <Link href={{ pathname: "/sign-in", query: returnTo ? { next: returnTo } : undefined }}>Войти</Link>}
  </p>;
}
