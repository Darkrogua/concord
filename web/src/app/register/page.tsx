"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { ConcordLogo, IconEye, IconEyeOff } from "@/components/Icons";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password, passwordConfirmation }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось зарегистрироваться");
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
          <h1 style={{ fontSize: 26, fontWeight: 800 }}>Регистрация</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Уже есть аккаунт?{" "}
            <Link href="/login" style={{ color: "var(--concord-primary)", fontWeight: 700 }}>
              Войти
            </Link>
          </p>
        </div>

        {done ? (
          <div className="stack">
            <div className="success-box">
              Письмо для подтверждения отправлено на <strong>{email}</strong>. Перейдите по ссылке из письма, чтобы активировать аккаунт.
            </div>
            <Link href="/login" className="btn btn-primary" style={{ width: "100%" }}>
              Перейти ко входу
            </Link>
          </div>
        ) : (
          <>
            <label className="field">
              <span>Имя и фамилия</span>
              <input
                className={`input ${error ? "input-error" : ""}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Иван Петров"
                required
              />
            </label>

            <label className="field">
              <span>Email</span>
              <input
                className={`input ${error ? "input-error" : ""}`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.ru"
                autoComplete="email"
                required
              />
            </label>

            <label className="field">
              <span>Пароль</span>
              <div className="input-wrap">
                <input
                  className={`input ${error ? "input-error" : ""}`}
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Минимум 6 символов"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="input-trailing"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Показать пароль"
                >
                  {showPass ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                </button>
              </div>
            </label>

            <label className="field">
              <span>Повторите пароль</span>
              <div className="input-wrap">
                <input
                  className={`input ${error ? "input-error" : ""}`}
                  type={showConfirm ? "text" : "password"}
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  placeholder="Повторите пароль"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="input-trailing"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label="Показать повтор пароля"
                >
                  {showConfirm ? <IconEyeOff size={18} /> : <IconEye size={18} />}
                </button>
              </div>
            </label>

            {error ? <p className="error">{error}</p> : null}

            <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
              {loading ? "Создаём аккаунт…" : "Зарегистрироваться"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
