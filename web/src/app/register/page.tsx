"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password, passwordConfirmation }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось зарегистрироваться");
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <div className="brand" style={{ marginBottom: 16 }}><span className="logo">C</span>Регистрация</div>
        {done ? (
          <p>Проверьте почту и подтвердите адрес. При локальной настройке копии писем можно посмотреть на <a href="/mailbox">/mailbox</a>.</p>
        ) : (
          <>
            <label className="field"><span>Имя</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <label className="field"><span>Email</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label className="field"><span>Пароль</span><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
            <label className="field"><span>Повтор пароля</span><input className="input" type="password" value={passwordConfirmation} onChange={(e) => setPasswordConfirmation(e.target.value)} required /></label>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn btn-primary" style={{ width: "100%" }}>Создать аккаунт</button>
          </>
        )}
        <p style={{ marginTop: 12 }}><Link href="/login">Уже есть аккаунт</Link></p>
      </form>
    </div>
  );
}
