"use client";

import { useActionState } from "react";
import { runFormAction } from "../lib/form-feedback";
import { ActionFeedback } from "./action-feedback";

export function ActionForm({ action, label, returnTo, confirmation }: {
  action: () => Promise<string>; label: string; returnTo?: string; confirmation?: string;
}) {
  const [feedback, submit, pending] = useActionState(() => runFormAction(action), "");
  return <form action={submit} onSubmit={(event) => {
    if (confirmation && !window.confirm(confirmation)) event.preventDefault();
  }}>
    <ActionFeedback message={feedback} returnTo={returnTo} />
    <button disabled={pending}>{pending ? "Отправка…" : label}</button>
  </form>;
}
