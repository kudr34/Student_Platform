"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { maxPasswordLength, minPasswordLength, signInSchema, signUpSchema } from "@student/core/auth/validation";
import { authClient } from "../lib/auth-client";

export function AuthForm({ mode, returnTo }: { mode: "sign-up" | "sign-in"; returnTo: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const signingUp = mode === "sign-up";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    try {
      const result = submissionMode === "sign-up"
        ? await authClient.signUp.email(parsed.data)
        : await authClient.signIn.email(parsed.data);
      if (!result.error) {
        window.location.assign(returnTo);
        return;
      }
      switch (result.error.code) {
        case "USER_ALREADY_EXISTS":
        case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
          setError("Этот email уже зарегистрирован.");
          break;
        case "INVALID_EMAIL_OR_PASSWORD":
          setError("Неверный email или пароль.");
          break;
        default:
          setError("Не удалось продолжить. Попробуйте ещё раз.");
      }
    } catch {
      setError("Не удалось связаться с сервером. Попробуйте ещё раз.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h1>{signingUp ? "Регистрация" : "Вход"}</h1>
      <form method="post" onSubmit={submit}>
        {signingUp && (
          <label>Отображаемое имя<input name="name" autoComplete="name" required /></label>
        )}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>
          Пароль
          <input
            name="password"
            type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? minPasswordLength : undefined}
            maxLength={maxPasswordLength}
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
