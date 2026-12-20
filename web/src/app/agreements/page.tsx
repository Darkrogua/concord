"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  api,
  deadlineUrgency,
  formatShortDate,
  initials,
  monthLabel,
  shortAgreementCode,
} from "@/lib/client";
import {
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconEdit,
  IconFlame,
  IconMore,
  IconPlus,
  IconSearch,
  IconStar,
  IconX,
} from "@/components/Icons";

type SectionSummary = {
  id: string;
  name: string;
  canVote?: boolean;
  progress?: { yes: number; no?: number; total: number } | null;
  participants?: { user: { id?: string; name: string } }[];
};

type Agreement = {
  id: string;
  title: string;
  status: string;
  statusLabel: string;
  deadline: string;
  createdAt?: string;
  isFavorite: boolean;
  isAuthor: boolean;
  author: { name: string };
  sections: SectionSummary[];
};

const TABS = [
  ["incoming", "Согласования"],
  ["favorites", "Избранное"],
  ["archive", "Архив"],
  ["outgoing", "Исходящие"],
  ["running", "Запущенные"],
  ["completed", "Завершенные"],
  ["trash", "Корзина"],
  ["all", "Все"],
] as const;

export default function AgreementsPage() {
  const router = useRouter();
  const [group, setGroup] = useState("incoming");
  const [sort, setSort] = useState("newest");
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [items, setItems] = useState<Agreement[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ group, sort });
      if (q.trim()) params.set("q", q.trim());
      const data = await api<{ data: Agreement[] }>(`/api/agreements?${params}`);
      setItems(data.data);
      setCounts((prev) => ({ ...prev, [group]: data.data.length }));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load().catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, sort]);

  useEffect(() => {
    Promise.all([
      api<{ data: Agreement[] }>("/api/agreements?group=incoming").catch(() => ({ data: [] })),
      api<{ data: Agreement[] }>("/api/agreements?group=favorites").catch(() => ({ data: [] })),
      api<{ data: Agreement[] }>("/api/agreements?group=archive").catch(() => ({ data: [] })),
    ]).then(([inc, fav, arc]) => {
      setCounts((prev) => ({
        ...prev,
        incoming: inc.data.length,
        favorites: fav.data.length,
        archive: arc.data.length,
      }));
    });
  }, []);

  async function toggleFavorite(e: React.MouseEvent, item: Agreement) {
    e.stopPropagation();
    await api(`/api/agreements/${item.id}/favorite`, { method: "POST" });
    setItems((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, isFavorite: !a.isFavorite } : a)),
    );
  }

  async function duplicateAgreement(e: React.MouseEvent, item: Agreement) {
    e.stopPropagation();
    const res = await api<{ data: { id: string } }>(`/api/agreements/${item.id}/duplicate`, {
      method: "POST",
    });
    router.push(`/agreements/${res.data.id}/edit`);
  }

  const visibleItems = useMemo(() => {
    if (!onlyOverdue) return items;
    return items.filter((item) => deadlineUrgency(item.deadline, item.status).tone === "overdue");
  }, [items, onlyOverdue]);

  const grouped = useMemo(() => {
    const out: { label: string; list: Agreement[] }[] = [];
    for (const item of visibleItems) {
      const lbl = monthLabel(item.createdAt || item.deadline);
      const last = out[out.length - 1];
      if (!last || last.label !== lbl) {
        out.push({ label: lbl, list: [item] });
      } else {
        last.list.push(item);
      }
    }
    return out;
  }, [visibleItems]);

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <h1 className="header-title">Все согласования</h1>
          <div className="row" style={{ gap: 6, position: "relative" }}>
            <button
              type="button"
              className={`icon-btn ${searchOpen ? "active" : ""}`}
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Поиск"
            >
              <IconSearch size={20} />
            </button>
            <button
              type="button"
              className={`icon-btn ${menuOpen ? "active" : ""}`}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Быстрые настройки списка"
            >
              <IconMore size={20} />
            </button>
            <Link href="/agreements/new" className="btn btn-primary btn-sm header-create">
              <IconPlus size={16} />
              Создать
            </Link>

            {menuOpen ? (
              <div className="popover-menu">
                <div className="popover-section-label">Фильтр</div>
                <button
                  type="button"
                  className={`popover-item ${onlyOverdue ? "active" : ""}`}
                  onClick={() => {
                    setOnlyOverdue((v) => !v);
                    setMenuOpen(false);
                  }}
                >
                  <span>Только просроченные</span>
                  {onlyOverdue ? <IconCheck size={15} /> : null}
                </button>

                <div className="popover-section-label" style={{ marginTop: 6 }}>Сортировка</div>
                {[
                  ["newest", "Сначала новые"],
                  ["oldest", "Сначала старые"],
                  ["deadline", "По сроку"],
                  ["activity", "По активности"],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={`popover-item ${sort === val ? "active" : ""}`}
                    onClick={() => {
                      setSort(val);
                      setMenuOpen(false);
                    }}
                  >
                    <span>{lbl}</span>
                    {sort === val ? <IconCheck size={15} /> : null}
                  </button>
                ))}

                <div className="popover-section-label" style={{ marginTop: 6 }}>Действия</div>
                <button
                  type="button"
                  className="popover-item"
                  onClick={async () => {
                    await api("/api/notifications/read-all", { method: "PUT" }).catch(() => {});
                    setMenuOpen(false);
                  }}
                >
                  <span>Прочитать все уведомления</span>
                </button>
                <Link
                  href="/settings"
                  className="popover-item"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>Настроить группы и проекты</span>
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="page stack">
        {/* Search bar overlay (Figma search) */}
        {searchOpen ? (
          <div className="row" style={{ gap: 8 }}>
            <div className="input-wrap" style={{ flex: 1 }}>
              <input
                className="input"
                placeholder="Поиск по названию, автору, разделу…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && load()}
                autoFocus
              />
              {q ? (
                <button
                  type="button"
                  className="input-trailing"
                  onClick={() => {
                    setQ("");
                    setTimeout(() => load(), 0);
                  }}
                  aria-label="Очистить поиск"
                >
                  <IconX size={16} />
                </button>
              ) : null}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => load()}>
              Найти
            </button>
          </div>
        ) : null}

        {/* Figma segmented filter tabs with red badges */}
        <div className="tabs-scroll" role="tablist">
          {TABS.map(([value, label]) => {
            const cnt = counts[value];
            const showBadge = (value === "incoming" || value === "favorites" || value === "archive") && typeof cnt === "number" && cnt > 0;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={group === value}
                className={`tab-pill ${group === value ? "active" : ""}`}
                onClick={() => setGroup(value)}
              >
                {label}
                {showBadge ? <span className="tab-pill-badge">{cnt > 99 ? "99+" : cnt}</span> : null}
              </button>
            );
          })}
        </div>

        {/* Sub-header: Последние + Сортировать по */}
        <div className="spread" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 8 }}>
            <strong style={{ fontSize: 18, fontWeight: 800 }}>Последние</strong>
            {onlyOverdue ? (
              <button
                type="button"
                className="badge badge-expired"
                onClick={() => setOnlyOverdue(false)}
                style={{ cursor: "pointer" }}
              >
                Просроченные ×
              </button>
            ) : null}
          </div>
          <label className="row" style={{ gap: 8, fontSize: 13, color: "var(--concord-secondary)" }}>
            <span>Сортировать по</span>
            <select
              className="select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              style={{ width: "auto", padding: "7px 12px", fontSize: 13, borderRadius: 10 }}
            >
              <option value="newest">Сначала новые</option>
              <option value="oldest">Сначала старые</option>
              <option value="deadline">По сроку</option>
              <option value="activity">По активности</option>
            </select>
          </label>
        </div>

        {loading ? (
          <div className="card" style={{ textAlign: "center", padding: 32 }}>
            <p className="muted" style={{ margin: 0 }}>Загружаем согласования…</p>
          </div>
        ) : null}

        {!loading && visibleItems.length === 0 ? (
          <div className="card stack" style={{ alignItems: "center", textAlign: "center", padding: 36 }}>
            <strong style={{ fontSize: 18 }}>В этом разделе пока пусто</strong>
            <p className="muted" style={{ margin: 0, maxWidth: 360, fontSize: 14 }}>
              Создайте новое согласование или переключитесь на другую вкладку, чтобы увидеть все проекты.
            </p>
            <div className="row">
              <Link href="/agreements/new" className="btn btn-primary">
                <IconPlus size={16} /> Создать согласование
              </Link>
              {group !== "all" ? (
                <button type="button" className="btn btn-outline" onClick={() => setGroup("all")}>
                  Показать все
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {grouped.map((bucket, idx) => (
          <div key={bucket.label} className="stack">
            {idx > 0 ? <h2 className="month-heading">{bucket.label}</h2> : null}
            {bucket.list.map((item) => {
              const yes = item.sections.reduce((sum, s) => sum + (s.progress?.yes || 0), 0);
              const total = item.sections.reduce((sum, s) => sum + (s.progress?.total || 0), 0);
              const percent = total ? Math.round((yes / total) * 100) : 0;
              const urgency = deadlineUrgency(item.deadline, item.status);
              const isExpanded = expandedId === item.id;

              // Collect unique participants across sections for Figma avatar stack
              const uniqueNames: string[] = [];
              for (const sec of item.sections) {
                for (const p of sec.participants || []) {
                  if (p.user?.name && !uniqueNames.includes(p.user.name)) {
                    uniqueNames.push(p.user.name);
                  }
                }
              }

              const statusToneClass =
                item.status === "completed"
                  ? "status-completed"
                  : item.status === "draft"
                    ? "status-draft"
                    : item.status === "archived"
                      ? "status-archived"
                      : item.status === "deleted" || urgency.tone === "overdue"
                        ? "status-overdue"
                        : urgency.tone === "urgent"
                          ? "status-urgent"
                          : "status-awaiting";

              const targetHref =
                item.status === "draft" && item.isAuthor
                  ? `/agreements/${item.id}/edit`
                  : `/agreements/${item.id}`;

              return (
                <article
                  key={item.id}
                  className="agreement-card"
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <div className="agreement-card-meta">
                    <span className="agreement-card-code">{shortAgreementCode(item.id)}</span>
                    <span>Создана: {formatShortDate(item.createdAt || item.deadline)}</span>
                  </div>

                  <h3 className="agreement-card-title">{item.title}</h3>

                  <div className="agreement-card-mid">
                    <div className="urgency-block">
                      <IconFlame
                        size={24}
                        className={`flame-icon flame-${item.status === "draft" ? "closed" : urgency.tone}`}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className={`deadline-line deadline-${item.status === "draft" ? "closed" : urgency.tone}`}>
                          <span>{formatShortDate(item.deadline)}</span>
                          {urgency.label ? <span>{urgency.label}</span> : null}
                        </div>
                        <div className="author-line">{item.author.name}</div>
                      </div>
                    </div>

                    <div className="avatar-stack" title={uniqueNames.join(", ") || "Участники"}>
                      {total > 0 ? (
                        <span className="avatar-stack-item avatar-stack-count">{total}</span>
                      ) : null}
                      {uniqueNames.slice(0, 3).map((name) => (
                        <span key={name} className="avatar-stack-item">
                          {initials(name)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="agreement-card-footer">
                    <span className={`status-text ${statusToneClass}`}>{item.statusLabel}</span>

                    <div className="card-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        onClick={(e) => toggleFavorite(e, item)}
                        aria-label={item.isFavorite ? "Убрать из избранного" : "В избранное"}
                        style={item.isFavorite ? { color: "#f59e0b" } : undefined}
                      >
                        <IconStar size={17} filled={item.isFavorite} />
                      </button>

                      {item.isAuthor ? (
                        <>
                          <button
                            type="button"
                            className="icon-btn icon-btn-sm"
                            onClick={(e) => duplicateAgreement(e, item)}
                            aria-label="Дублировать"
                          >
                            <IconCopy size={17} />
                          </button>
                          <Link
                            href={`/agreements/${item.id}/edit`}
                            className="icon-btn icon-btn-sm"
                            onClick={(e) => e.stopPropagation()}
                            aria-label="Редактировать"
                          >
                            <IconEdit size={17} />
                          </Link>
                        </>
                      ) : null}

                      <span className="vote-ratio">
                        <span className="vote-ratio-yes">{yes}</span>
                        <span className="vote-ratio-total">/{total}</span>
                      </span>
                    </div>
                  </div>

                  <div className="progress-track">
                    <span
                      className={`progress-fill ${item.status === "completed" ? "progress-fill-green" : ""}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  {/* Figma accordion: expanded inline sections */}
                  {isExpanded ? (
                    <div className="card-expanded" onClick={(e) => e.stopPropagation()}>
                      {item.sections.length > 0 ? (
                        item.sections.map((sec) => {
                          const sYes = sec.progress?.yes || 0;
                          const sTotal = sec.progress?.total || 0;
                          const sPct = sTotal ? Math.round((sYes / sTotal) * 100) : 0;
                          return (
                            <div key={sec.id} className="mini-section-row">
                              <div className="spread" style={{ fontSize: 13 }}>
                                <strong>{sec.name}</strong>
                                <span className="row" style={{ gap: 4, fontWeight: 700, color: "var(--concord-primary)" }}>
                                  <IconCheck size={14} /> {sYes} из {sTotal}
                                </span>
                              </div>
                              <div className="progress-track" style={{ height: 6 }}>
                                <span className="progress-fill" style={{ width: `${sPct}%` }} />
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Разделы ещё не добавлены</p>
                      )}

                      <div className="spread" style={{ marginTop: 4 }}>
                        <span className="muted" style={{ fontSize: 12 }}>
                          Нажмите, чтобы перейти к деталям и голосованию
                        </span>
                        <Link href={targetHref} className="btn btn-primary btn-sm">
                          Открыть <IconChevronRight size={15} />
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
