"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { api } from "@/lib/client";

function ResetForm() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: params.get("token"), password, passwordConfirmation }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сбросить пароль");
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Новый пароль</h1>
        {done ? <p>Пароль обновлён. <Link href="/login">Войти</Link></p> : (
          <>
            <label className="field"><span>Пароль</span><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
            <label className="field"><span>Повтор</span><input className="input" type="password" value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)} required /></label>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn btn-primary" style={{ width: "100%" }}>Сохранить</button>
          </>
        )}
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
