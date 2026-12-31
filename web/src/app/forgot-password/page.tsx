"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/client";
import { ConcordLogo } from "@/components/Icons";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      await api("/api/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
      setDone(true);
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
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Восстановление пароля</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Укажите email, и мы отправим ссылку для смены пароля.
          </p>
        </div>

        {done ? (
          <div className="success-box">
            Если аккаунт с таким адресом существует, письмо со ссылкой уже отправлено.
          </div>
        ) : (
          <>
            <label className="field">
              <span>Email</span>
              <input
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.ru"
                required
              />
            </label>
            <button className="btn btn-primary" style={{ width: "100%", marginTop: 6 }} disabled={loading}>
              {loading ? "Отправляем…" : "Отправить ссылку"}
            </button>
          </>
        )}

        <div style={{ textAlign: "center", marginTop: 18 }}>
          <Link href="/login" style={{ color: "var(--concord-primary)", fontSize: 14, fontWeight: 600 }}>
            Вернуться ко входу
          </Link>
        </div>
      </form>
    </div>
  );
}
