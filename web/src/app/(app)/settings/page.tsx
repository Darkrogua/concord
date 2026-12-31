"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { IconChevronRight, IconPlus, IconUser, IconUsers } from "@/components/Icons";

export default function SettingsPage() {
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string; isDefault: boolean }[]>([]);
  const [projectName, setProjectName] = useState("");
  const [groupName, setGroupName] = useState("");

  async function load() {
    const [projectData, groupData] = await Promise.all([
      api<{ data: { id: string; name: string }[] }>("/api/projects"),
      api<{ data: { id: string; name: string; isDefault: boolean }[] }>("/api/agreement-groups"),
    ]);
    setProjects(projectData.data);
    setGroups(groupData.data);
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <h1 className="header-title">Настройки</h1>
        </div>
      </header>

      <div className="page stack">
        <Link href="/groups" className="card spread settings-link">
          <div className="row" style={{ gap: 12 }}>
            <span className="avatar-circle avatar-circle-tint"><IconUsers size={18} /></span>
            <div>
              <strong style={{ fontSize: 15 }}>Группы участников</strong>
              <div className="muted" style={{ fontSize: 13 }}>Списки коллег для быстрого добавления в разделы</div>
            </div>
          </div>
          <IconChevronRight size={18} className="muted" />
        </Link>

        <Link href="/profile" className="card spread settings-link">
          <div className="row" style={{ gap: 12 }}>
            <span className="avatar-circle avatar-circle-tint"><IconUser size={18} /></span>
            <div>
              <strong style={{ fontSize: 15 }}>Профиль и подписи</strong>
              <div className="muted" style={{ fontSize: 13 }}>Имя, тёмная тема и переключение рабочих подписей</div>
            </div>
          </div>
          <IconChevronRight size={18} className="muted" />
        </Link>

        <div className="section-strip-card">
          <div className="section-strip-header">
            <span className="section-strip-title">Проекты</span>
          </div>
          <div className="section-strip-body stack-sm">
            {projects.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 14 }}>Проектов пока нет</p> : null}
            {projects.map((project) => (
              <div
                key={project.id}
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "var(--concord-bg)",
                  fontWeight: 600,
                  fontSize: 14,
                }}
              >
                {project.name}
              </div>
            ))}
            <div className="row" style={{ marginTop: 6 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Название нового проекта"
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!projectName.trim()}
                onClick={async () => {
                  await api("/api/projects", { method: "POST", body: JSON.stringify({ name: projectName }) });
                  setProjectName("");
                  await load();
                }}
              >
                <IconPlus size={15} /> Добавить
              </button>
            </div>
          </div>
        </div>

        <Link href="/settings/filters" className="card spread settings-link">
          <div className="row" style={{ gap: 12 }}>
            <span className="avatar-circle avatar-circle-tint"><IconUsers size={18} /></span>
            <div>
              <strong style={{ fontSize: 15 }}>Группы согласований и фильтры</strong>
              <div className="muted" style={{ fontSize: 13 }}>Порядок, названия и видимость вкладок</div>
            </div>
          </div>
          <IconChevronRight size={18} className="muted" />
        </Link>

        <div className="section-strip-card" hidden>
          <div className="section-strip-body stack-sm">
            {groups.map((group) => (
              <div
                key={group.id}
                className="spread"
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "var(--concord-bg)",
                  fontSize: 14,
                }}
              >
                <strong>{group.name}</strong>
                {group.isDefault ? <span className="badge badge-draft">системная</span> : null}
              </div>
            ))}
            <div className="row" style={{ marginTop: 6 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Своя группа фильтров"
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!groupName.trim()}
                onClick={async () => {
                  await api("/api/agreement-groups", {
                    method: "POST",
                    body: JSON.stringify({ name: groupName, filters: { group: "all" } }),
                  });
                  setGroupName("");
                  await load();
                }}
              >
                <IconPlus size={15} /> Сохранить фильтр
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
