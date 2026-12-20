"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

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

  useEffect(() => { load(); }, []);

  return (
    <div>
      <header className="header"><div className="brand">Настройки</div></header>
      <div className="page stack">
        <Link href="/groups" className="card">Группы участников</Link>
        <Link href="/profile" className="card">Профиль и подписи</Link>
        <div className="card stack">
          <strong>Проекты</strong>
          {projects.map((project) => <div key={project.id}>{project.name}</div>)}
          <div className="row">
            <input className="input" value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="Новый проект" />
            <button className="btn btn-secondary" onClick={async () => { await api("/api/projects", { method: "POST", body: JSON.stringify({ name: projectName }) }); setProjectName(""); await load(); }}>Добавить</button>
          </div>
        </div>
        <div className="card stack">
          <strong>Группы согласований</strong>
          {groups.map((group) => <div key={group.id}>{group.name}{group.isDefault ? " · системная" : ""}</div>)}
          <div className="row">
            <input className="input" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="Своя группа" />
            <button className="btn btn-secondary" onClick={async () => { await api("/api/agreement-groups", { method: "POST", body: JSON.stringify({ name: groupName, filters: { group: "all" } }) }); setGroupName(""); await load(); }}>Сохранить фильтр</button>
          </div>
        </div>
      </div>
    </div>
  );
}
