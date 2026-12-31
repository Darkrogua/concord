"use client";

import { useUserTimezone } from "@/lib/timezone-client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client";
import { IconBell, IconCheck, IconChevronRight } from "@/components/Icons";
import { UserAvatar } from "@/components/UserAvatar";

type Item = {
  id: string;
  title: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
  data?: { agreementId?: string };
  actor?: { name: string; photo?: string | null } | null;
  userPhoto?: string | null;
};

export default function NotificationsPage() {
  useUserTimezone();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const data = await api<{ data: Item[] }>("/api/notifications");
      setItems(data.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load().catch(() => setLoading(false));
  }, []);

  const unreadCount = items.filter((i) => !i.readAt).length;

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <h1 className="header-title">
            Уведомления
            {unreadCount > 0 ? <span className="badge badge-expired">{unreadCount}</span> : null}
          </h1>
          {unreadCount > 0 ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                await api("/api/notifications/read-all", { method: "PUT" });
                await load();
              }}
            >
              <IconCheck size={15} /> Прочитать все
            </button>
          ) : null}
        </div>
      </header>

      <div className="page stack">
        {loading ? <p className="muted">Загружаем уведомления…</p> : null}

        {!loading && items.length === 0 ? (
          <div className="card stack" style={{ alignItems: "center", textAlign: "center", padding: 36 }}>
            <span className="avatar-circle avatar-circle-lg avatar-circle-tint">
              <IconBell size={20} />
            </span>
            <strong style={{ fontSize: 17 }}>Уведомлений пока нет</strong>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Здесь появятся приглашения на согласование, ответы участников и напоминания о сроках.
            </p>
          </div>
        ) : null}

        {items.map((item) => (
          <article
            key={item.id}
            className={`card stack-sm ${!item.readAt ? "card-tint" : ""}`}
            style={{ opacity: item.readAt ? 0.78 : 1 }}
          >
            <div className="spread">
              <div className="row" style={{ gap: 8, alignItems: "center" }}>
                {!item.readAt ? (
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "var(--concord-primary)",
                      flexShrink: 0,
                    }}
                  />
                ) : null}
                <UserAvatar
                  name={item.actor?.name || "Concord"}
                  photo={item.actor ? item.actor.photo : item.userPhoto}
                  className="avatar-circle avatar-circle-tint"
                />
                <strong style={{ fontSize: 15 }}>{item.title}</strong>
              </div>
              <span className="muted" style={{ fontSize: 12 }}>{formatDate(item.createdAt)}</span>
            </div>

            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: "var(--concord-secondary)" }}>
              {item.message}
            </p>

            <div className="spread" style={{ marginTop: 4 }}>
              {item.data?.agreementId ? (
                <Link href={`/agreements/${item.data.agreementId}`} className="btn btn-secondary btn-sm">
                  Открыть согласование <IconChevronRight size={14} />
                </Link>
              ) : (
                <span />
              )}
              {!item.readAt ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={async () => {
                    await api(`/api/notifications/${item.id}/read`, { method: "PUT" });
                    await load();
                  }}
                >
                  Прочитано
                </button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
