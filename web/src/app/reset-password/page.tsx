"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { api } from "@/lib/client";
import { ConcordLogo, IconEye, IconEyeOff } from "@/components/Icons";

function ResetForm() {
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: params.get("token"), password, passwordConfirmation }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сбросить пароль");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <div className="stack-sm" style={{ alignItems: "center", textAlign: "center", marginBottom: 22 }}>
          <Link href="/" className="brand" style={{ marginBottom: 4 }}>
            <ConcordLogo size={44} />
          </Link>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Новый пароль</h1>
        </div>

        {done ? (
          <div className="stack">
            <div className="success-box">Пароль успешно обновлён.</div>
            <Link href="/login" className="btn btn-primary" style={{ width: "100%" }}>Войти</Link>
          </div>
        ) : (
          <>
            <label className="field">
              <span>Новый пароль</span>
              <div className="input-wrap">
                <input
                  className="input"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button type="button" className="input-trailing" onClick={() => setShowPass((v) => !v)}>
                  {showPass ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                </button>
              </div>
            </label>
            <label className="field">
              <span>Повторите пароль</span>
              <input
                className="input"
                type={showPass ? "text" : "password"}
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                required
              />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
              {loading ? "Сохраняем…" : "Сохранить"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
