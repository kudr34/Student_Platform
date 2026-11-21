"use client";

import { useActionState, useState } from "react";
import { createInviteAction } from "./actions";

export function InviteForm({ groupId, visibleIds }: { groupId: string; visibleIds: string[] }) {
  const [copyStatus, setCopyStatus] = useState("");
  const [result, action, pending] = useActionState(() => {
    setCopyStatus("");
    return createInviteAction(groupId);
  }, null);
  const url = result?.id && visibleIds.includes(result.id) ? result.url : undefined;

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("Ссылка скопирована.");
    } catch {
      setCopyStatus("Выделите и скопируйте ссылку вручную.");
    }
  }

  return (
    <>
      <form action={action}>
        <button disabled={pending}>{pending ? "Создание…" : "Создать приглашение"}</button>
      </form>
      {result?.error && <p role="alert">{result.error}</p>}
      {url && (
        <>
          <label>Ссылка-приглашение<input value={url} readOnly onFocus={(event) => event.target.select()} /></label>
          <small>Скопируйте ссылку сейчас. После обновления страницы её можно будет отозвать.</small>
          <p><button type="button" onClick={() => copy(url)}>Скопировать ссылку</button></p>
          <p role="status">{copyStatus}</p>
        </>
      )}
    </>
  );
}
