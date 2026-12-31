"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { api } from "@/lib/client";
import { ConcordLogo, IconEye, IconEyeOff } from "@/components/Icons";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      router.push(params.get("redirect") || "/agreements");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось войти");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <div className="stack-sm" style={{ alignItems: "center", textAlign: "center", marginBottom: 24 }}>
          <Link href="/" className="brand" style={{ marginBottom: 4 }}>
            <ConcordLogo size={44} />
          </Link>
          <h1 style={{ fontSize: 26, fontWeight: 800 }}>Вход в Concord</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Нет аккаунта?{" "}
            <Link href="/register" style={{ color: "var(--concord-primary)", fontWeight: 700 }}>
              Зарегистрироваться
            </Link>
          </p>
        </div>

        <label className="field">
          <span>Email</span>
          <input
            className={`input ${error ? "input-error" : ""}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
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
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              placeholder="Введите пароль"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="input-trailing"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
            >
              {showPassword ? <IconEyeOff size={18} /> : <IconEye size={18} />}
            </button>
          </div>
        </label>

        {error ? <p className="error">{error}</p> : null}

        <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
          {loading ? "Входим…" : "Войти"}
        </button>

        <div style={{ textAlign: "center", marginTop: 18 }}>
          <Link href="/forgot-password" style={{ color: "var(--concord-primary)", fontSize: 14, fontWeight: 600 }}>
            Забыли пароль?
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
