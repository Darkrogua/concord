"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { IconChevronLeft, IconPlus, IconSearch, IconTrash } from "@/components/Icons";
import { UserAvatar } from "@/components/UserAvatar";

type Group = { id: string; name: string; users: { id: string; name: string; photo?: string | null }[] };
type Hit = { id: string; name: string; email: string; photo?: string | null };

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState<string | null>(null);

  async function load() {
    const data = await api<{ data: Group[] }>("/api/user-groups");
    setGroups(data.data);
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="icon-btn" onClick={() => router.push("/settings")} aria-label="Назад">
              <IconChevronLeft size={22} />
            </button>
            <h1 className="header-title">Группы участников</h1>
          </div>
        </div>
      </header>

      <div className="page stack">
        <div className="card row">
          <input
            className="input"
            style={{ flex: 1 }}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Название новой группы (например: Юристы)"
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!name.trim()}
            onClick={async () => {
              await api("/api/user-groups", { method: "POST", body: JSON.stringify({ name, userIds: [] }) });
              setName("");
              await load();
            }}
          >
            <IconPlus size={15} /> Создать
          </button>
        </div>

        {groups.map((group) => (
          <article key={group.id} className="section-strip-card">
            <div className="section-strip-header">
              <span className="section-strip-title">{group.name}</span>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  await api(`/api/user-groups/${group.id}`, { method: "DELETE" });
                  await load();
                }}
              >
                <IconTrash size={14} /> Удалить
              </button>
            </div>

            <div className="section-strip-body stack-sm">
              {group.users.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 13 }}>Участников пока нет</p> : null}
              {group.users.map((user) => (
                <div key={user.id} className="spread" style={{ padding: "6px 0", borderBottom: "1px solid var(--concord-border)" }}>
                  <div className="row" style={{ gap: 8 }}>
                    <UserAvatar name={user.name} photo={user.photo} className="avatar-circle avatar-circle-tint" />
                    <strong style={{ fontSize: 14 }}>{user.name}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      await api(`/api/user-groups/${group.id}`, {
                        method: "PUT",
                        body: JSON.stringify({ userIds: group.users.filter((item) => item.id !== user.id).map((item) => item.id) }),
                      });
                      await load();
                    }}
                  >
                    Убрать
                  </button>
                </div>
              ))}

              <div className="row" style={{ marginTop: 6 }}>
                <input
                  className="input"
                  style={{ flex: 1 }}
                  value={active === group.id ? query : ""}
                  onFocus={() => setActive(group.id)}
                  onChange={(e) => {
                    setActive(group.id);
                    setQuery(e.target.value);
                  }}
                  placeholder="Найти пользователя"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    setActive(group.id);
                    const data = await api<{ data: Hit[] }>(`/api/users/search?q=${encodeURIComponent(query)}`);
                    setHits(data.data);
                  }}
                >
                  <IconSearch size={15} /> Найти
                </button>
              </div>

              {active === group.id && hits.length > 0 ? (
                <div className="row">
                  {hits.map((hit) => (
                    <button
                      key={hit.id}
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        const ids = [...new Set([...group.users.map((user) => user.id), hit.id])];
                        await api(`/api/user-groups/${group.id}`, { method: "PUT", body: JSON.stringify({ userIds: ids }) });
                        await load();
                      }}
                    >
                      <UserAvatar name={hit.name} photo={hit.photo} className="avatar-circle" style={{ width: 20, height: 20, fontSize: 10 }} /> {hit.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
