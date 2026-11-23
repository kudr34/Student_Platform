"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { maxPasswordLength, minPasswordLength, signInSchema, signUpSchema } from "@student/core/auth/validation";
import { authClient } from "../lib/auth-client";
import { authErrorMessage, authNetworkError } from "../lib/auth-errors";

export function AuthForm({ mode, returnTo }: { mode: "sign-up" | "sign-in"; returnTo: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const signingUp = mode === "sign-up";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const submission = signingUp
      ? { mode: "sign-up" as const, parsed: signUpSchema.safeParse(fields) }
      : { mode: "sign-in" as const, parsed: signInSchema.safeParse(fields) };
    const { mode: submissionMode, parsed } = submission;

    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setError("");
    setPending(true);
    const confirmationError = signingUp
      ? "Не удалось подтвердить сеанс. Регистрация могла завершиться. Попробуйте войти в аккаунт."
      : "Не удалось подтвердить вход. Обновите страницу, чтобы проверить сеанс.";
    let verifySession = false;
    try {
      const result = submissionMode === "sign-up"
        ? await authClient.signUp.email(parsed.data)
        : await authClient.signIn.email(parsed.data);
      if (!result.error) {
        verifySession = true;
        const session = await authClient.getSession({ fetchOptions: { cache: "no-store" } });
        if (session.error) {
          setError(confirmationError);
          return;
        }
        if (!session.data?.session || session.data.user.id !== result.data?.user.id) {
          setError("Сеанс не сохранился. Разрешите cookies для этого адреса и войдите снова.");
          return;
        }
        window.location.assign(returnTo);
        return;
      }
      setError(authErrorMessage(result.error, signingUp
        ? "Сервер отклонил регистрацию. Проверьте данные и повторите попытку."
        : "Сервер отклонил вход. Повторите попытку."));
    } catch {
      setError(verifySession ? confirmationError : signingUp
        ? "Не удалось получить ответ сервера. Регистрация могла завершиться. Попробуйте войти в аккаунт."
        : authNetworkError);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1>{signingUp ? "Регистрация" : "Вход"}</h1>
      <form method="post" onSubmit={submit}>
        {signingUp && (
          <label>Отображаемое имя<input name="name" autoComplete="name" disabled={pending} required /></label>
        )}
        <label>Email<input name="email" type="email" autoComplete="email" disabled={pending} required /></label>
        <label>
          Пароль
          <input
            name="password"
            type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? minPasswordLength : undefined}
            maxLength={maxPasswordLength}
            disabled={pending}
            required
          />
        </label>
        {signingUp && <small>От {minPasswordLength} до {maxPasswordLength} символов.</small>}
        {error && <p role="alert">{error}</p>}
        <button disabled={pending}>{pending ? "Отправка…" : signingUp ? "Зарегистрироваться" : "Войти"}</button>
      </form>
      <p>
        <Link href={{
          pathname: signingUp ? "/sign-in" : "/sign-up",
          query: returnTo === "/" ? undefined : { next: returnTo },
        }}>
          {signingUp ? "Войти в аккаунт" : "Зарегистрироваться"}
        </Link>
      </p>
    </>
  );
}
