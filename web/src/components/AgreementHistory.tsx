"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/lib/client";
import { formatInTimezone } from "@/lib/timezone";
import { useUserTimezone } from "@/lib/timezone-client";

type Revision = {
  id: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
  authorName: string;
};

type Snapshot = {
  title: string;
  description: string | null;
  deadline: string;
  publishDate: string | null;
  status: string;
  sections: {
    id: string;
    name: string;
    participants: { userId: string }[];
    blocks: { id: string; type: string; title?: string | null }[];
  }[];
};

export function AgreementHistory({
  agreementId,
  onRestored,
}: {
  agreementId: string;
  onRestored: () => Promise<void> | void;
}) {
  const timezone = useUserTimezone();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Revision[]>([]);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ id: string; summary: string; snapshot: Snapshot } | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadList() {
    const data = await api<{ data: Revision[] }>("/api/agreements/" + agreementId + "/revisions");
    setItems(data.data);
  }

  useEffect(() => {
    if (!open) return;
    setError("");
    setPreview(null);
    loadList().catch((err) => setError(err instanceof Error ? err.message : "Не удалось загрузить историю"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, agreementId]);

  function when(value: string) {
    return formatInTimezone(value, timezone, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function view(id: string) {
    setError("");
    try {
      const data = await api<{ data: { id: string; summary: string; snapshot: Snapshot } }>(
        "/api/agreements/" + agreementId + "/revisions/" + id,
      );
      setPreview(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось открыть версию");
    }
  }

  async function restore(id: string, confirmVoteReset = false) {
    setBusy(true);
    setError("");
    try {
      await api("/api/agreements/" + agreementId + "/revisions/" + id + "/restore", {
        method: "POST",
        body: JSON.stringify({ confirmVoteReset }),
      });
      await onRestored();
      await loadList();
      setPreview(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Не удалось восстановить версию";
      if (!confirmVoteReset && message.includes("сбросит голоса")) {
        if (window.confirm(message + " Продолжить?")) {
          setBusy(false);
          await restore(id, true);
          return;
        }
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
        История
      </button>
      {open ? createPortal(
        <div className="history-backdrop" onClick={() => setOpen(false)}>
          <aside className="history-panel" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="История изменений">
            <div className="history-head">
              <strong>История изменений</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Закрыть</button>
            </div>
            {error ? <p className="error">{error}</p> : null}
            {preview ? (
              <div className="stack-sm">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>К списку</button>
                <strong>{preview.snapshot.title}</strong>
                <p className="muted">{preview.summary}</p>
                {preview.snapshot.description ? <p>{preview.snapshot.description}</p> : null}
                {preview.snapshot.sections.map((section) => (
                  <div key={section.id} className="card">
                    <strong>{section.name}</strong>
                    <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                      Блоков: {section.blocks.length}, участников: {section.participants.length}
                    </p>
                  </div>
                ))}
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => restore(preview.id)}>
                  Восстановить эту версию
                </button>
              </div>
            ) : (
              <div className="stack-sm">
                {items.length === 0 ? <p className="muted">Пока нет сохранённых версий</p> : null}
                {items.map((item) => (
                  <div key={item.id} className="history-item">
                    <div>
                      <strong>{item.authorName}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>{when(item.updatedAt || item.createdAt)}</div>
                      <div>{item.summary}</div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => view(item.id)}>Просмотр</button>
                      <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => restore(item.id)}>Восстановить</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
