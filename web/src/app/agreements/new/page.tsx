"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/client";

export default function NewAgreementPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [publishDate, setPublishDate] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    setDeadline(toLocal(date));
    api<{ data: { id: string; name: string }[] }>("/api/projects").then((data) => setProjects(data.data));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const data = await api<{ data: { id: string } }>("/api/agreements", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          deadline: new Date(deadline).toISOString(),
          publishDate: publishDate ? new Date(publishDate).toISOString() : null,
          projectId: projectId || null,
        }),
      });
      router.push(`/agreements/${data.data.id}/edit`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать");
    }
  }

  return (
    <div>
      <header className="header"><div className="brand">Новое согласование</div></header>
      <form className="page card" onSubmit={submit}>
        <label className="field"><span>Название</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
        <label className="field"><span>Описание</span><textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label className="field"><span>Дедлайн</span><input className="input" type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} required /></label>
        <label className="field"><span>Дата публикации</span><input className="input" type="datetime-local" value={publishDate} onChange={(e) => setPublishDate(e.target.value)} /></label>
        <label className="field"><span>Проект</span>
          <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Без проекта</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn btn-primary">Сохранить черновик</button>
      </form>
    </div>
  );
}

function toLocal(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
