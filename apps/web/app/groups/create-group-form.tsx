"use client";

import { useActionState, useState } from "react";
import { runFormAction } from "../lib/form-feedback";
import { ActionFeedback } from "../ui/action-feedback";
import { createGroupAction } from "./actions";

export function CreateGroupForm() {
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("Москва");
  const [error, action, pending] = useActionState((previous: string, data: FormData) =>
    runFormAction(() => createGroupAction(previous, data)), "");

  return (
    <form className="create-group-form" action={action}>
      <label>Название группы<input name="name" maxLength={120} required readOnly={pending} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Часовой пояс<input name="timezone" required readOnly={pending} value={timezone} onChange={(event) => setTimezone(event.target.value)} /></label>
      <ActionFeedback message={error} returnTo="/groups" />
      <button disabled={pending}>{pending ? "Создание…" : "Создать группу"}</button>
    </form>
  );
}
