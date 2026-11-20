"use client";

import { useState } from "react";
import { authClient } from "../lib/auth-client";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setFailed(true);
        return;
      }
      window.location.replace("/sign-in");
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {failed && <p role="alert">Не удалось выйти. Попробуйте ещё раз.</p>}
      <button type="button" onClick={signOut} disabled={pending}>{pending ? "Выход…" : "Выйти"}</button>
    </>
  );
}
