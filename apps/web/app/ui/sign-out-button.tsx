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
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 4H5v16h5m4-12 4 4-4 4m4-4H9" />
        </svg>
        {pending ? "Выход…" : "Выйти"}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
