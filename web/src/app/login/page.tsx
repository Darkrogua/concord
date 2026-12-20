"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { api } from "@/lib/client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        <div className="brand" style={{ marginBottom: 16 }}>
          <span className="logo">C</span>
          Вход
        </div>
        <label className="field"><span>Email</span><input className="input" value={email} onChange={(e) => setEmail(e.target.value)} type="email" required /></label>
        <label className="field"><span>Пароль</span><input className="input" value={password} onChange={(e) => setPassword(e.target.value)} type="password" required /></label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary" style={{ width: "100%" }} disabled={loading}>{loading ? "Входим…" : "Войти"}</button>
        <div className="row" style={{ marginTop: 12 }}>
          <Link href="/register">Регистрация</Link>
          <Link href="/forgot-password">Забыли пароль?</Link>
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
