"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, formatDate } from "@/lib/client";

type Agreement = {
  id: string;
  title: string;
  status: string;
  statusLabel: string;
  deadline: string;
  isFavorite: boolean;
  isAuthor: boolean;
  author: { name: string };
  sections: { progress?: { yes: number; total: number } | null }[];
};

const TABS = [
  ["incoming", "Входящие"],
  ["outgoing", "Исходящие"],
  ["running", "Запущенные"],
  ["favorites", "Избранное"],
  ["completed", "Завершенные"],
  ["archive", "Архив"],
  ["trash", "Корзина"],
  ["all", "Все"],
];

export default function AgreementsPage() {
  const router = useRouter();
  const [group, setGroup] = useState("incoming");
  const [sort, setSort] = useState("newest");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ group, sort });
    if (q.trim()) params.set("q", q.trim());
    const data = await api<{ data: Agreement[] }>(`/api/agreements?${params}`);
    setItems(data.data);
    setLoading(false);
  }

  useEffect(() => {
    load().catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, sort]);

  const empty = useMemo(() => !loading && items.length === 0, [loading, items]);

  return (
    <div>
      <header className="header">
        <div className="brand"><span className="logo">C</span>Все проекты</div>
        <Link href="/agreements/new" className="btn btn-primary">Создать</Link>
      </header>
      <div className="page stack">
        <div className="row">
          <input className="input" placeholder="Поиск по названию, автору, разделу" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} />
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} style={{ maxWidth: 180 }}>
            <option value="newest">Сначала новые</option>
            <option value="oldest">Сначала старые</option>
            <option value="deadline">По сроку</option>
            <option value="activity">По активности</option>
          </select>
          <button className="btn btn-secondary" onClick={() => load()}>Найти</button>
        </div>
        <div className="tabs">
          {TABS.map(([value, label]) => (
            <button key={value} className={`tab ${group === value ? "active" : ""}`} onClick={() => setGroup(value)}>{label}</button>
          ))}
        </div>
        {loading ? <p className="muted">Загрузка…</p> : null}
        {empty ? <div className="card"><p>Список пуст</p><Link href="/agreements/new" className="btn btn-primary">Создать согласование</Link></div> : null}
        {items.map((item) => {
          const yes = item.sections.reduce((sum, section) => sum + (section.progress?.yes || 0), 0);
          const total = item.sections.reduce((sum, section) => sum + (section.progress?.total || 0), 0);
          const percent = total ? Math.round((yes / total) * 100) : 0;
          return (
            <article key={item.id} className="card" onClick={() => router.push(item.status === "draft" && item.isAuthor ? `/agreements/${item.id}/edit` : `/agreements/${item.id}`)} style={{ cursor: "pointer" }}>
              <div className="spread">
                <span className={`badge badge-${item.status}`}>{item.statusLabel}</span>
                <span className="muted">{formatDate(item.deadline)}</span>
              </div>
              <h2 style={{ margin: "8px 0" }}>{item.title}</h2>
              <p className="muted" style={{ margin: 0 }}>{item.author.name}</p>
              <div className="progress" style={{ margin: "10px 0" }}><span style={{ width: `${percent}%` }} /></div>
              <div className="spread">
                <span className="muted">{yes} из {total}</span>
                <div className="row" onClick={(e) => e.stopPropagation()}>
                  <button className="btn btn-ghost" onClick={async () => { await api(`/api/agreements/${item.id}/favorite`, { method: "POST" }); await load(); }}>{item.isFavorite ? "★" : "☆"}</button>
                  <button className="btn btn-ghost" onClick={async () => { const data = await api<{ data: { id: string } }>(`/api/agreements/${item.id}/duplicate`, { method: "POST" }); router.push(`/agreements/${data.data.id}/edit`); }}>Копия</button>
                  {item.isAuthor && item.status === "draft" ? <Link href={`/agreements/${item.id}/edit`} className="btn btn-ghost">Изменить</Link> : null}
                  {item.isAuthor && group === "trash" ? <button className="btn btn-secondary" onClick={async () => { await api(`/api/agreements/${item.id}/restore`, { method: "POST" }); await load(); }}>Восстановить</button> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
