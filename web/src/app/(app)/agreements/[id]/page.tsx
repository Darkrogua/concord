"use client";

import { useUserTimezone } from "@/lib/timezone-client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BlockView } from "@/components/BlockView";
import {
  api,
  deadlineUrgency,
  formatShortDate,
  shortAgreementCode,
} from "@/lib/client";
import { UserAvatar } from "@/components/UserAvatar";
import {
  IconArchive,
  IconCheck,
  IconChevronLeft,
  IconCopy,
  IconEdit,
  IconFlame,
  IconSettings,
  IconShare,
  IconTrash,
  IconX,
} from "@/components/Icons";

type Agreement = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  statusLabel: string;
  deadline: string;
  createdAt?: string;
  isAuthor: boolean;
  isApproved?: boolean | null;
  publicToken?: string | null;
  author?: { name: string; photo?: string | null };
  sections: {
    id: string;
    name: string;
    canVote: boolean;
    ownVote?: string | null;
    progress?: { yes: number; no?: number; total: number } | null;
    participants: { userId?: string; photo?: string | null; user: { name: string; photo?: string | null } }[];
    blocks: {
      id: string;
      type: string;
      title?: string | null;
      content: Record<string, unknown>;
      files?: { id: string; name: string; size: number }[];
    }[];
    votes: { id: string; photo?: string | null; user: { name: string; photo?: string | null }; vote: string; comment?: string | null }[];
  }[];
};

export default function AgreementDetailPage() {
  useUserTimezone();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<Agreement | null>(null);
  const [activeTab, setActiveTab] = useState<string>("all");
  const [comment, setComment] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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

  if (!item) {
    return (
      <div className="page" style={{ paddingTop: 40, textAlign: "center" }}>
        {error ? <p className="error">{error}</p> : <p className="muted">Загрузка согласования…</p>}
      </div>
    );
  }

  const code = shortAgreementCode(item.id);
  const urgency = deadlineUrgency(item.deadline, item.status);
  const displayedSections =
    activeTab === "all" ? item.sections : item.sections.filter((s) => s.id === activeTab);

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="row" style={{ gap: 8, minWidth: 0, flexWrap: "nowrap" }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => router.push("/agreements")}
              aria-label="Назад к списку"
            >
              <IconChevronLeft size={22} />
            </button>
            <h1 className="header-title header-title-truncate">
              <span style={{ color: "var(--concord-primary)" }}>{code}</span>
              <span className="header-title-truncate">{item.title}</span>
            </h1>
          </div>

          <div className="row" style={{ gap: 6, flexShrink: 0 }}>
            {item.publicToken ? (
              <button
                type="button"
                className="icon-btn"
                title="Скопировать публичную ссылку"
                onClick={() => {
                  navigator.clipboard.writeText(`${location.origin}/share/${item.publicToken}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <IconCheck size={19} /> : <IconShare size={19} />}
              </button>
            ) : null}
            {item.isAuthor ? (
              <Link href={`/agreements/${item.id}/edit`} className="icon-btn" title="Настройки и редактирование">
                <IconSettings size={20} />
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <div className="page stack">
        {/* Figma section tabs pill bar */}
        {item.sections.length > 1 ? (
          <div className="tabs-scroll">
            <button
              type="button"
              className={`tab-pill ${activeTab === "all" ? "active" : ""}`}
              onClick={() => setActiveTab("all")}
            >
              Все разделы ({item.sections.length})
            </button>
            {item.sections.map((section) => (
              <button
                key={section.id}
                type="button"
                className={`tab-pill ${activeTab === section.id ? "active" : ""}`}
                onClick={() => setActiveTab(section.id)}
              >
                {section.name}
              </button>
            ))}
          </div>
        ) : null}

        {/* Agreement summary card */}
        <div className="card stack-sm">
          <div className="spread">
            <span className={`badge badge-${item.status}`}>{item.statusLabel}</span>
            <span className={`deadline-line deadline-${urgency.tone}`}>
              <IconFlame size={16} className={`flame-icon flame-${urgency.tone}`} />
              до {formatShortDate(item.deadline)} {urgency.label}
            </span>
          </div>

          <h2 style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>{item.title}</h2>
          {item.description ? (
            <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>{item.description}</p>
          ) : null}

          {item.isApproved === true ? (
            <div className="success-box">Итог: документ успешно согласован всеми участниками</div>
          ) : null}
          {item.isApproved === false ? (
            <div className="error">Итог: документ не согласован</div>
          ) : null}
          {copied ? <div className="success-box">Публичная ссылка скопирована в буфер обмена</div> : null}

          <div className="row" style={{ marginTop: 6 }}>
            {item.isAuthor && item.status === "draft" ? (
              <Link href={`/agreements/${item.id}/edit`} className="btn btn-primary btn-sm">
                <IconEdit size={15} /> Редактировать
              </Link>
            ) : null}
            {item.isAuthor && item.status === "awaiting" ? (
              <Link href={`/agreements/${item.id}/edit`} className="btn btn-secondary btn-sm">
                <IconEdit size={15} /> Корректировать разделы
              </Link>
            ) : null}
            {item.isAuthor ? (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  const data = await api<{ data: { id: string } }>(`/api/agreements/${item.id}/duplicate`, {
                    method: "POST",
                  });
                  router.push(`/agreements/${data.data.id}/edit`);
                }}
              >
                <IconCopy size={15} /> Дублировать
              </button>
            ) : null}
            {item.isAuthor && (item.status === "completed" || item.status === "expired") ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  const data = await api<{ data: Agreement }>(`/api/agreements/${item.id}/restart`, {
                    method: "POST",
                    body: JSON.stringify({
                      deadline: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
                    }),
                  });
                  setItem(data.data);
                }}
              >
                Перезапустить (+7 дней)
              </button>
            ) : null}
            {item.isAuthor && item.status !== "archived" ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  await api(`/api/agreements/${item.id}/archive`, { method: "POST" });
                  await load();
                }}
              >
                <IconArchive size={15} /> В архив
              </button>
            ) : null}
            {item.isAuthor && item.status !== "deleted" ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  await api(`/api/agreements/${item.id}`, { method: "DELETE" });
                  router.push("/agreements");
                }}
              >
                <IconTrash size={15} /> В корзину
              </button>
            ) : null}
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}

        {/* Sections */}
        {displayedSections.map((section) => {
          const total = section.progress?.total ?? section.participants.length;
          const yesCount = section.progress?.yes ?? section.votes.filter((v) => v.vote === "yes").length;
          const noCount = section.progress?.no ?? section.votes.filter((v) => v.vote === "no").length;
          const pendingCount = Math.max(0, total - yesCount - noCount);
          const yesPct = total ? Math.round((yesCount / total) * 100) : 0;
          const noPct = total ? Math.round((noCount / total) * 100) : 0;
          const pendingPct = total ? Math.max(0, 100 - yesPct - noPct) : 0;

          return (
            <section key={section.id} className="stack">
              {/* Section header card (Figma tinted strip) */}
              <div className="card card-tint spread" style={{ padding: "14px 16px" }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "var(--concord-text)" }}>
                    {section.name}
                  </div>
                  <div className="muted" style={{ fontSize: 13 }}>
                    Участников: {total} · Проголосовало «Да»: {yesCount}
                  </div>
                </div>
                {item.isAuthor ? (
                  <Link href={`/agreements/${item.id}/edit`} className="icon-btn" aria-label="Настроить раздел">
                    <IconSettings size={19} />
                  </Link>
                ) : null}
              </div>

              {/* Section blocks */}
              {section.blocks.map((block) => (
                <BlockView key={block.id} block={block} />
              ))}

              {/* Figma Voting & 3-Bar Progress Summary Card */}
              <div className="vote-summary-card stack">
                <div className="agreement-card-meta" style={{ marginBottom: 0 }}>
                  <span className="agreement-card-code">{code}</span>
                  <span>Создана: {formatShortDate(item.createdAt || item.deadline)}</span>
                </div>

                <div className="spread">
                  <div className="urgency-block">
                    <IconFlame size={22} className={`flame-icon flame-${urgency.tone}`} />
                    <div>
                      <div className={`deadline-line deadline-${urgency.tone}`}>
                        <span>{formatShortDate(item.deadline)}</span>
                        <span>{urgency.label}</span>
                      </div>
                      <div className="author-line">Согласующих: {total} чел.</div>
                    </div>
                  </div>
                  <div className="avatar-stack">
                    {total > 0 ? <span className="avatar-stack-item avatar-stack-count">{total}</span> : null}
                    {section.participants.slice(0, 4).map((p, idx) => (
                      <UserAvatar
                        key={idx}
                        name={p.user.name}
                        photo={p.photo ?? p.user.photo}
                        className="avatar-stack-item"
                        title={p.user.name}
                      />
                    ))}
                  </div>
                </div>

                {/* 3 Progress Bars from Figma (Согласовано / Не согласовано / Не голосовали) */}
                {section.progress ? (
                  <div className="stack-sm">
                    <div className="vote-bar-row">
                      <div className="vote-bar-label">
                        <span>Согласовано</span>
                        <span style={{ color: "var(--concord-primary)" }}>{yesPct}%</span>
                      </div>
                      <div className="progress-track">
                        <span className="progress-fill" style={{ width: `${yesPct}%` }} />
                      </div>
                    </div>

                    <div className="vote-bar-row">
                      <div className="vote-bar-label">
                        <span>Не согласовано</span>
                        <span style={{ color: "var(--concord-red)" }}>{noPct}%</span>
                      </div>
                      <div className="progress-track">
                        <span className="progress-fill progress-fill-red" style={{ width: `${noPct}%` }} />
                      </div>
                    </div>

                    <div className="vote-bar-row">
                      <div className="vote-bar-label">
                        <span>Не голосовали</span>
                        <span className="muted">{pendingPct}% ({pendingCount})</span>
                      </div>
                      <div className="progress-track">
                        <span className="progress-fill progress-fill-muted" style={{ width: `${pendingPct}%` }} />
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                    Результаты откроются после вашего голоса.
                  </p>
                )}

                {/* Individual votes list */}
                {section.votes.length > 0 ? (
                  <div className="stack-sm" style={{ paddingTop: 6, borderTop: "1px solid var(--concord-border)" }}>
                    {section.votes.map((entry) => (
                      <div key={entry.id} className="spread" style={{ fontSize: 14, alignItems: "flex-start" }}>
                        <div className="row" style={{ gap: 8 }}>
                          <UserAvatar
                            name={entry.user.name}
                            photo={entry.photo ?? entry.user.photo}
                            className="avatar-circle"
                            style={{ width: 26, height: 26, fontSize: 11 }}
                          />
                          <div>
                            <strong>{entry.user.name}</strong>
                            {entry.comment ? (
                              <div className="muted" style={{ fontSize: 13 }}>{entry.comment}</div>
                            ) : null}
                          </div>
                        </div>
                        <span className={`badge ${entry.vote === "yes" ? "badge-completed" : "badge-expired"}`}>
                          {entry.vote === "yes" ? "Согласовано" : "Отклонено"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Interactive voting controls */}
                {section.canVote ? (
                  <div className="vote-box stack-sm">
                    <div className="spread">
                      <strong style={{ fontSize: 15 }}>Ваше решение по разделу</strong>
                      {section.ownVote ? (
                        <span className={`badge ${section.ownVote === "yes" ? "badge-completed" : "badge-expired"}`}>
                          Текущий голос: {section.ownVote === "yes" ? "Да" : "Нет"}
                        </span>
                      ) : null}
                    </div>
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ flex: 1 }}
                        onClick={() => vote(section.id, "yes")}
                      >
                        <IconCheck size={17} /> Согласовать (Да)
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        style={{ flex: 1 }}
                        onClick={() => setRejecting(rejecting === section.id ? null : section.id)}
                      >
                        <IconX size={17} /> Отклонить (Нет)
                      </button>
                    </div>
                    {rejecting === section.id ? (
                      <div className="stack-sm" style={{ marginTop: 6 }}>
                        <textarea
                          className="textarea"
                          placeholder="Обязательно укажите причину отказа или необходимые правки…"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                        />
                        <div className="row" style={{ justifyContent: "flex-end" }}>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRejecting(null)}>
                            Отмена
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => vote(section.id, "no")}
                          >
                            Подтвердить отказ
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
