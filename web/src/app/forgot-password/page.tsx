"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await api("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
    setDone(true);
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Восстановление пароля</h1>
        {done ? <p>Если аккаунт существует, мы отправили ссылку на почту.</p> : (
          <>
            <label className="field"><span>Email</span><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <button className="btn btn-primary" style={{ width: "100%" }}>Отправить ссылку</button>
          </>
        )}
        <p><Link href="/login">Назад ко входу</Link></p>
      </form>
    </div>
  );
}
