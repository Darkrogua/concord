"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { IconChevronLeft, IconPlus } from "@/components/Icons";

type Project = { id: string; name: string };

export default function NewAgreementPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api<{ data: Project[] }>("/api/projects")
      .then((data) => setProjects(data.data))
      .catch(() => {});
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api<{ data: { id: string } }>("/api/agreements", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          deadline: new Date(deadline).toISOString(),
          projectId: projectId || null,
        }),
      });
      router.push(`/agreements/${data.data.id}/edit`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать согласование");
      setLoading(false);
    }
  }

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="icon-btn" onClick={() => router.back()} aria-label="Назад">
              <IconChevronLeft size={22} />
            </button>
            <h1 className="header-title">Новое согласование</h1>
          </div>
        </div>
      </header>

      <div className="page">
        <form className="card stack" onSubmit={submit}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 4 }}>Основные параметры</h2>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              После создания черновика вы сможете добавить разделы, блоки и назначить согласующих.
            </p>
          </div>

          <label className="field">
            <span>Название согласования</span>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Договор № 154 — Релиз нового сайта"
              required
            />
          </label>

          <label className="field">
            <span>Описание (необязательно)</span>
            <textarea
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Краткий контекст для участников согласования…"
            />
          </label>

          <div className="row" style={{ alignItems: "flex-start" }}>
            <label className="field" style={{ flex: 1, minWidth: 220 }}>
              <span>Срок согласования (дедлайн)</span>
              <input
                className="input"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
              />
            </label>

            <label className="field" style={{ flex: 1, minWidth: 220 }}>
              <span>Проект</span>
              <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Без проекта</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
          </div>

          {error ? <p className="error">{error}</p> : null}

          <div className="row" style={{ justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" className="btn btn-outline" onClick={() => router.back()}>
              Отмена
            </button>
            <button className="btn btn-primary" disabled={loading}>
              <IconPlus size={16} />
              {loading ? "Создаём…" : "Создать черновик"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
