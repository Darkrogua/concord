"use client";

import { useUserTimezone } from "@/lib/timezone-client";

import Link from "next/link";
import { AppSelect } from "@/components/Select";
import { FilterTabs } from "@/components/FilterTabs";
import { isAgreementTabActive, resolveSelectedTabId, selectedTabSlug, tabSeenKey } from "@/lib/agreement-tabs";
import { useTabViews } from "@/lib/use-tab-views";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  deadlineUrgency,
  formatShortDate,
  monthLabel,
  shortAgreementCode,
} from "@/lib/client";
import { UserAvatar } from "@/components/UserAvatar";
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
  participants?: { userId?: string; photo?: string | null; user: { id?: string; name: string; photo?: string | null } }[];
};

type Agreement = {
  id: string;
  title: string;
  status: string;
  statusLabel: string;
  deadline: string;
  createdAt?: string;
  updatedAt?: string;
  publishDate?: string | null;
  favoritedAt?: string | null;
  isFavorite: boolean;
  isAuthor: boolean;
  author: { name: string; photo?: string | null };
  sections: SectionSummary[];
};

type FilterTab = { id: string; slug: string | null; label: string };

const FALLBACK_TABS: FilterTab[] = [
  { id: "incoming", slug: "incoming", label: "Согласования" },
  { id: "favorites", slug: "favorites", label: "Избранное" },
  { id: "archive", slug: "archive", label: "Архив" },
  { id: "outgoing", slug: "outgoing", label: "Исходящие" },
  { id: "running", slug: "running", label: "Запущенные" },
  { id: "completed", slug: "completed", label: "Завершенные" },
  { id: "trash", slug: "trash", label: "Корзина" },
  { id: "all", slug: "all", label: "Все" },
];

function latestInTab(tab: string, items: Agreement[]) {
  return items.reduce((latest, item) => {
    const values = tab === "favorites"
      ? [item.favoritedAt || item.updatedAt || item.createdAt]
      : tab === "incoming"
        ? [item.publishDate, item.createdAt]
        : [item.updatedAt || item.createdAt];
    for (const value of values) {
      const time = value ? new Date(value).getTime() : 0;
      if (Number.isFinite(time) && time > latest) latest = time;
    }
    return latest;
  }, 0);
}

export default function AgreementsPage() {
  useUserTimezone();
  const router = useRouter();
  const [group, setGroup] = useState("incoming");
  const [tabs, setTabs] = useState<FilterTab[]>(FALLBACK_TABS);
  const [sort, setSort] = useState("newest");
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [items, setItems] = useState<Agreement[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [tabLatest, setTabLatest] = useState<Record<string, number>>({});
  const tabsRef = useRef<FilterTab[]>(FALLBACK_TABS);
  const selectedSeenKey = (() => {
    const tab = tabs.find((item) => item.id === group) || tabs.find((item) => item.slug === group);
    return tab ? tabSeenKey(tab) : group;
  })();
  const hasNewTabItems = useTabViews(selectedSeenKey, tabLatest);
  const [loading, setLoading] = useState(true);
  const loadRequest = useRef(0);
  const filterKey = group + ":" + sort;
  const [loadedFilter, setLoadedFilter] = useState<string | null>(null);
  const listLoading = loading || loadedFilter !== filterKey;

  async function load() {
    const request = ++loadRequest.current;
    setLoading(true);
    try {
      const currentTabs = tabsRef.current;
      const slug = selectedTabSlug(group, currentTabs);
      const selected = currentTabs.find((item) => item.id === group) || currentTabs.find((item) => item.slug === group);
      const params = slug ? new URLSearchParams({ group: slug, sort }) : new URLSearchParams({ groupId: selected ? selected.id : group, sort });
      if (q.trim()) params.set("q", q.trim());
      const data = await api<{ data: Agreement[] }>("/api/agreements?" + params);
      if (request !== loadRequest.current) return;
      setItems(slug === "archive" ? data.data.filter((item) => item.status === "archived") : data.data);
      const countKey = selected ? selected.id : group;
      const latestKey = selected ? tabSeenKey(selected) : group;
      setCounts((prev) => ({ ...prev, [countKey]: data.data.length }));
      if (!q.trim()) {
        setTabLatest((prev) => ({ ...prev, [latestKey]: latestInTab(slug || "custom", data.data) }));
      }
    } catch (error) {
      if (request !== loadRequest.current) return;
      setItems([]);
      throw error;
    } finally {
      if (request === loadRequest.current) {
        setLoadedFilter(filterKey);
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    api<{ data: { id: string; name: string; slug: string | null; isHidden: boolean; filters?: { group?: string } }[] }>("/api/agreement-groups")
      .then((data) => {
        const next = data.data
          .filter((item) => !item.isHidden)
          .map((item) => ({
            id: item.id,
            slug: item.slug,
            label: item.name,
          }));
        if (next.length) {
          tabsRef.current = next;
          setTabs(next);
          setGroup((current) => resolveSelectedTabId(current, next));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    load().catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, sort]);

  useEffect(() => {
    Promise.all([
      api<{ data: { id: string; slug: string | null }[] }>("/api/agreement-groups"),
      api<{ data: Record<string, { count: number; latest: string | null }> }>("/api/agreement-groups/counts"),
    ]).then(([groups, countsData]) => {
      const nextCounts: Record<string, number> = {};
      const nextLatest: Record<string, number> = {};
      for (const groupItem of groups.data) {
        const row = countsData.data[groupItem.id];
        if (!row) continue;
        nextCounts[groupItem.id] = row.count;
        nextLatest[tabSeenKey(groupItem)] = row.latest ? new Date(row.latest).getTime() : 0;
      }
      setCounts((prev) => ({ ...prev, ...nextCounts }));
      setTabLatest((prev) => ({ ...prev, ...nextLatest }));
    }).catch(() => {});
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
    if (listLoading) return [];
    if (!onlyOverdue) return items;
    return items.filter((item) => deadlineUrgency(item.deadline, item.status).tone === "overdue");
  }, [items, onlyOverdue, listLoading]);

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
                  href="/settings/filters"
                  className="popover-item"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>Настроить группы фильтров</span>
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
        <FilterTabs active={group}>
          {tabs.map((tab) => {
            const value = tab.id;
            const label = tab.label;
            const cnt = counts[value];
            const seenKey = tabSeenKey(tab);
            const showBadge = (tab.slug === "incoming" || tab.slug === "favorites" || tab.slug === "archive" || !tab.slug) && typeof cnt === "number" && cnt > 0;
            const active = isAgreementTabActive(group, tab);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`tab-pill ${active ? "active" : ""}`}
                onClick={() => {
                  setGroup(value);
                  setExpandedId(null);
                }}
              >
                {label}
                {showBadge ? <span className={"tab-pill-badge" + (hasNewTabItems(seenKey) ? " tab-pill-badge-new" : "")}>{cnt > 99 ? "99+" : cnt}</span> : null}
              </button>
            );
          })}
        </FilterTabs>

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
          <div className="row" style={{ gap: 8, fontSize: 13, color: "var(--concord-secondary)" }}>
            <span>Сортировать по</span>
            <AppSelect
              className="appselect-compact"
              aria-label="Сортировать по"
              value={sort}
              onValueChange={setSort}
              options={[
                { value: "newest", label: "Сначала новые" },
                { value: "oldest", label: "Сначала старые" },
                { value: "deadline", label: "По сроку" },
                { value: "activity", label: "По активности" },
              ]}
            />
          </div>
        </div>

        {listLoading ? (
          <div className="card" style={{ textAlign: "center", padding: 32 }}>
            <p className="muted" style={{ margin: 0 }}>Загружаем согласования…</p>
          </div>
        ) : null}

        {!listLoading && visibleItems.length === 0 ? (
          <div className="card stack" style={{ alignItems: "center", textAlign: "center", padding: 36 }}>
            <strong style={{ fontSize: 18 }}>В этом разделе пока пусто</strong>
            <p className="muted" style={{ margin: 0, maxWidth: 360, fontSize: 14 }}>
              Создайте новое согласование или переключитесь на другую вкладку, чтобы увидеть все проекты.
            </p>
            <div className="row">
              <Link href="/agreements/new" className="btn btn-primary">
                <IconPlus size={16} /> Создать согласование
              </Link>
              {selectedTabSlug(group, tabs) !== "all" ? (
                <button type="button" className="btn btn-outline" onClick={() => {
                  const allTab = tabs.find((tab) => tab.slug === "all");
                  setGroup(allTab ? allTab.id : "all");
                }}>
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
              const uniqueParticipants: { name: string; photo?: string | null }[] = [];
              const seenNames = new Set<string>();
              for (const sec of item.sections) {
                for (const p of sec.participants || []) {
                  if (p.user?.name && !seenNames.has(p.user.name)) {
                    seenNames.add(p.user.name);
                    uniqueParticipants.push({ name: p.user.name, photo: p.photo ?? p.user.photo ?? null });
                  }
                }
              }
              const uniqueNames = uniqueParticipants.map((p) => p.name);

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
                        <div className="author-line row" style={{ gap: 6 }}>
                          <UserAvatar name={item.author.name} photo={item.author.photo} className="avatar-circle" style={{ width: 20, height: 20, fontSize: 10 }} />
                          {item.author.name}
                        </div>
                      </div>
                    </div>

                    <div className="avatar-stack" title={uniqueNames.join(", ") || "Участники"}>
                      {total > 0 ? (
                        <span className="avatar-stack-item avatar-stack-count">{total}</span>
                      ) : null}
                      {uniqueParticipants.slice(0, 3).map((p) => (
                        <UserAvatar
                          key={p.name}
                          name={p.name}
                          photo={p.photo}
                          className="avatar-stack-item"
                          title={p.name}
                        />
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
