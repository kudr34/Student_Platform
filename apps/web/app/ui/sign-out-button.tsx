"use client";

import { useState } from "react";
import { authClient } from "../lib/auth-client";
import { authErrorMessage, authNetworkError } from "../lib/auth-errors";

export function SignOutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setPending(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError(authErrorMessage(result.error, "Сервер отклонил выход. Повторите попытку."));
        return;
      }
      window.location.replace("/");
    } catch {
      setError(authNetworkError);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button className="sign-out" type="button" onClick={signOut} disabled={pending}>
        {pending ? "Выход…" : "Выйти"}
        <span className="sign-out-icon" aria-hidden="true" />
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
