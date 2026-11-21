"use client";

import { useActionState } from "react";
import { createGroupAction } from "./actions";

export function CreateGroupForm() {
  const [error, action, pending] = useActionState(createGroupAction, "");

  return (
    <form action={action}>
      <label>Название группы<input name="name" maxLength={120} required /></label>
      <label>Часовой пояс<input name="timezone" defaultValue="Москва" required /></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={pending}>{pending ? "Создание…" : "Создать группу"}</button>
    </form>
  );
}
