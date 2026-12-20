"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client";

type Group = { id: string; name: string; users: { id: string; name: string; email: string }[] };
type Hit = { id: string; name: string; email: string };

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState<string | null>(null);

  async function load() {
    const data = await api<{ data: Group[] }>("/api/user-groups");
    setGroups(data.data);
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <header className="header"><div className="brand">Группы участников</div></header>
      <div className="page stack">
        <div className="card row">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Название группы" />
          <button className="btn btn-primary" onClick={async () => { await api("/api/user-groups", { method: "POST", body: JSON.stringify({ name }) }); setName(""); await load(); }}>Создать</button>
        </div>
        {groups.map((group) => (
          <article key={group.id} className="card stack">
            <div className="spread">
              <strong>{group.name}</strong>
              <button className="btn btn-danger" onClick={async () => { await api(`/api/user-groups/${group.id}`, { method: "DELETE" }); await load(); }}>Удалить</button>
            </div>
            {group.users.map((user) => (
              <div key={user.id} className="spread">
                <span>{user.name}</span>
                <button className="btn btn-ghost" onClick={async () => {
                  await api(`/api/user-groups/${group.id}`, { method: "PUT", body: JSON.stringify({ userIds: group.users.filter((item) => item.id !== user.id).map((item) => item.id) }) });
                  await load();
                }}>Убрать</button>
              </div>
            ))}
            <div className="row">
              <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти пользователя" />
              <button className="btn btn-secondary" onClick={async () => {
                setActive(group.id);
                const data = await api<{ data: Hit[] }>(`/api/users/search?q=${encodeURIComponent(query)}`);
                setHits(data.data);
              }}>Найти</button>
            </div>
            {active === group.id ? hits.map((hit) => (
              <button key={hit.id} className="btn btn-ghost" onClick={async () => {
                const ids = [...new Set([...group.users.map((user) => user.id), hit.id])];
                await api(`/api/user-groups/${group.id}`, { method: "PUT", body: JSON.stringify({ userIds: ids }) });
                await load();
              }}>Добавить {hit.name}</button>
            )) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
