"use client";

import { useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client";

type Mail = { id: string; to: string; subject: string; text: string; createdAt: string };

export default function MailboxClient() {
  const [items, setItems] = useState<Mail[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: Mail[] }>("/api/mailbox")
      .then((data) => setItems(data.data))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div className="page stack">
      <h1>Предпросмотр исходящих писем</h1>
      <p className="muted">Здесь появляются копии писем подтверждения, восстановления пароля и уведомлений (только локальный режим).</p>
      {error ? <p className="error">{error}</p> : null}
      {items.map((item) => (
        <article key={item.id} className="card">
          <div className="spread"><strong>{item.subject}</strong><span className="muted">{formatDate(item.createdAt)}</span></div>
          <p className="muted">{item.to}</p>
          <pre style={{ whiteSpace: "pre-wrap" }}>{item.text}</pre>
        </article>
      ))}
    </div>
  );
}