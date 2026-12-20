"use client";

import { useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client";

type Item = { id: string; title: string; message: string; readAt?: string | null; createdAt: string; data?: { agreementId?: string } };

export default function NotificationsPage() {
  const [items, setItems] = useState<Item[]>([]);

  async function load() {
    const data = await api<{ data: Item[] }>("/api/notifications");
    setItems(data.data);
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <header className="header">
        <div className="brand">События</div>
        <button className="btn btn-secondary" onClick={async () => { await api("/api/notifications/read-all", { method: "PUT" }); await load(); }}>Прочитать все</button>
      </header>
      <div className="page stack">
        {items.length === 0 ? <p className="muted">Пока нет уведомлений</p> : null}
        {items.map((item) => (
          <article key={item.id} className="card" style={{ opacity: item.readAt ? 0.7 : 1 }}>
            <strong>{item.title}</strong>
            <p>{item.message}</p>
            <div className="spread">
              <span className="muted">{formatDate(item.createdAt)}</span>
              {!item.readAt ? <button className="btn btn-ghost" onClick={async () => { await api(`/api/notifications/${item.id}/read`, { method: "PUT" }); await load(); }}>Отметить прочитанным</button> : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
