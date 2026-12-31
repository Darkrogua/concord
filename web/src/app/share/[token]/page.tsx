"use client";

import { useUserTimezone } from "@/lib/timezone-client";
import { setUserTimezone } from "@/lib/timezone";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BlockView } from "@/components/BlockView";
import { api, formatShortDate, shortAgreementCode } from "@/lib/client";
import { ConcordLogo } from "@/components/Icons";

type SharedAgreement = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  statusLabel: string;
  deadline: string;
  sections: {
    id: string;
    name: string;
    blocks: {
      id: string;
      type: string;
      title?: string | null;
      content: Record<string, unknown>;
      files?: { id: string; name: string; size: number }[];
    }[];
  }[];
};

export default function SharePage() {
  useUserTimezone();
  const { token } = useParams<{ token: string }>();
  const [item, setItem] = useState<SharedAgreement | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ user: { timezone?: string } | null }>("/api/auth/me")
      .then((data) => setUserTimezone(data.user?.timezone))
      .catch(() => {});
  }, []);

  useEffect(() => {
    api<{ data: SharedAgreement }>(`/api/agreements/share/${token}`)
      .then((data) => setItem(data.data))
      .catch((err) => setError(err.message));
  }, [token]);

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <Link href="/" className="brand">
            <ConcordLogo size={32} />
            <span>Concord</span>
          </Link>
          <Link href="/login" className="btn btn-primary btn-sm">Войти</Link>
        </div>
      </header>

      <div className="page stack">
        {!item ? (
          <div className="card" style={{ textAlign: "center", padding: 32 }}>
            {error ? <p className="error">{error}</p> : <p className="muted">Загрузка документа…</p>}
          </div>
        ) : (
          <>
            <div className="card stack-sm">
              <div className="spread">
                <span className={`badge badge-${item.status}`}>{item.statusLabel}</span>
                <span className="muted" style={{ fontSize: 13 }}>
                  {shortAgreementCode(item.id)} · до {formatShortDate(item.deadline)}
                </span>
              </div>
              <h1 style={{ fontSize: 22, fontWeight: 800 }}>{item.title}</h1>
              {item.description ? <p className="muted" style={{ margin: 0 }}>{item.description}</p> : null}
            </div>

            {item.sections.map((section) => (
              <section key={section.id} className="stack">
                <div className="card card-tint" style={{ padding: "12px 16px" }}>
                  <strong style={{ fontSize: 16 }}>{section.name}</strong>
                </div>
                {section.blocks.map((block) => (
                  <BlockView key={block.id} block={block} />
                ))}
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
