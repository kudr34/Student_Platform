"use client";

import { useActionState, useState } from "react";
import { inviteCreationUnknown, runFormAction } from "../lib/form-feedback";
import { ActionFeedback } from "../ui/action-feedback";
import { createInviteAction } from "./actions";

export function InviteForm({ groupId, visibleIds }: { groupId: string; visibleIds: string[] }) {
  const [latestInvite, setLatestInvite] = useState<{ id: string; url: string } | null>(null);
  const [copyStatus, setCopyStatus] = useState<{ url: string; message: string } | null>(null);
  const [error, action, pending] = useActionState(async () => {
    const result = await runFormAction(() => createInviteAction(groupId), inviteCreationUnknown);
    if (typeof result === "string") return result;
    setLatestInvite(result);
    return "";
  }, "");
  const url = latestInvite && visibleIds.includes(latestInvite.id) ? latestInvite.url : undefined;

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus({ url, message: "Ссылка скопирована." });
    } catch {
      setCopyStatus({ url, message: "Выделите и скопируйте ссылку вручную." });
    }
  }

  return (
    <>
      <form action={action}>
        <button disabled={pending}>{pending ? "Создание…" : "Создать приглашение"}</button>
      </form>
      <ActionFeedback message={error} returnTo={`/groups/${groupId}`} />
      {url && (
        <>
          <label>Ссылка-приглашение<input value={url} readOnly onFocus={(event) => event.target.select()} /></label>
          <small>Скопируйте ссылку сейчас. После обновления страницы её можно будет отозвать.</small>
          <p><button type="button" onClick={() => copy(url)}>Скопировать ссылку</button></p>
          <p role="status">{copyStatus?.url === url && copyStatus.message}</p>
        </>
      )}
    </>
  );
}
