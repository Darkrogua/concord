"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BlockView } from "@/components/BlockView";
import { api, formatDate } from "@/lib/client";

type Agreement = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  statusLabel: string;
  deadline: string;
  isAuthor: boolean;
  isApproved?: boolean | null;
  publicToken?: string | null;
  sections: {
    id: string;
    name: string;
    canVote: boolean;
    ownVote?: string | null;
    progress?: { yes: number; total: number } | null;
    participants: { user: { name: string } }[];
    blocks: { id: string; type: string; title?: string | null; content: Record<string, unknown>; files?: { id: string; name: string; size: number }[] }[];
    votes: { id: string; user: { name: string }; vote: string; comment?: string | null }[];
  }[];
};

export default function AgreementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<Agreement | null>(null);
  const [comment, setComment] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ data: Agreement }>(`/api/agreements/${id}`);
    setItem(data.data);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function vote(sectionId: string, choice: "yes" | "no") {
    try {
      const data = await api<{ data: Agreement }>(`/api/sections/${sectionId}/vote`, {
        method: "POST",
        body: JSON.stringify({ vote: choice, comment }),
      });
      setItem(data.data);
      setRejecting(null);
      setComment("");
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось проголосовать");
    }
  }

  if (!item) return <div className="page">{error || "Загрузка…"}</div>;

  return (
    <div>
      <header className="header">
        <button className="btn btn-ghost" onClick={() => router.push("/agreements")}>Назад</button>
        <div className="brand">{item.title}</div>
      </header>
      <div className="page stack">
        <div className="card">
          <div className="spread">
            <span className={`badge badge-${item.status}`}>{item.statusLabel}</span>
            <span className="muted">до {formatDate(item.deadline)}</span>
          </div>
          {item.description ? <p>{item.description}</p> : null}
          {item.isApproved === true ? <p>Итог: согласовано</p> : null}
          {item.isApproved === false ? <p>Итог: не согласовано</p> : null}
          <div className="row">
            {item.isAuthor && item.status === "draft" ? <Link href={`/agreements/${item.id}/edit`} className="btn btn-primary">Редактировать</Link> : null}
            {item.isAuthor && item.status === "awaiting" ? <Link href={`/agreements/${item.id}/edit`} className="btn btn-secondary">Корректировать разделы</Link> : null}
            {item.publicToken ? <button className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(`${location.origin}/share/${item.publicToken}`)}>Скопировать ссылку</button> : null}
            {item.isAuthor ? <button className="btn btn-secondary" onClick={async () => { const data = await api<{ data: { id: string } }>(`/api/agreements/${item.id}/duplicate`, { method: "POST" }); router.push(`/agreements/${data.data.id}/edit`); }}>Дублировать</button> : null}
            {item.isAuthor && ["completed", "expired", "archived"].includes(item.status) ? <button className="btn btn-secondary" onClick={async () => { await api(`/api/agreements/${item.id}/restart`, { method: "POST" }); router.push(`/agreements/${item.id}/edit`); }}>Запустить снова</button> : null}
            {item.isAuthor && ["completed", "expired"].includes(item.status) ? <button className="btn btn-ghost" onClick={async () => { await api(`/api/agreements/${item.id}/archive`, { method: "POST" }); await load(); }}>В архив</button> : null}
            {item.isAuthor && item.status !== "deleted" ? <button className="btn btn-danger" onClick={async () => { await api(`/api/agreements/${item.id}`, { method: "DELETE" }); router.push("/agreements"); }}>В корзину</button> : null}
          </div>
        </div>
        {error ? <p className="error">{error}</p> : null}
        {item.sections.map((section) => (
          <section key={section.id} className="card section-card">
            <div className="spread">
              <h2 style={{ margin: 0 }}>{section.name}</h2>
              {section.progress ? <span className="muted">{section.progress.yes} из {section.progress.total}</span> : null}
            </div>
            {section.participants.length ? <p className="muted">Участники: {section.participants.map((p) => p.user.name).join(", ")}</p> : null}
            {section.blocks.map((block) => <BlockView key={block.id} block={block} />)}
            <div className="vote-box">
              <strong>{section.canVote || section.ownVote ? "Согласовать?" : "Результаты"}</strong>
              {section.canVote && rejecting !== section.id ? (
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn btn-primary" onClick={() => vote(section.id, "yes")}>Да</button>
                  <button className="btn btn-danger" onClick={() => setRejecting(section.id)}>Нет</button>
                </div>
              ) : null}
              {rejecting === section.id ? (
                <div className="stack" style={{ marginTop: 8 }}>
                  <textarea className="textarea" maxLength={500} placeholder="Почему?" value={comment} onChange={(e) => setComment(e.target.value)} />
                  <div className="row">
                    <button className="btn btn-danger" onClick={() => vote(section.id, "no")}>Отправить отказ</button>
                    <button className="btn btn-ghost" onClick={() => setRejecting(null)}>Отмена</button>
                  </div>
                </div>
              ) : null}
              {section.ownVote ? <p>Ваш голос: {section.ownVote === "yes" ? "Да" : "Нет"}</p> : null}
              {section.votes?.length ? (
                <div className="stack" style={{ marginTop: 8 }}>
                  {section.votes.map((voteItem) => (
                    <div key={voteItem.id} className="spread">
                      <span>{voteItem.user.name}</span>
                      <span>{voteItem.vote === "yes" ? "Да" : "Нет"}</span>
                      {voteItem.comment ? <span className="muted">{voteItem.comment}</span> : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
