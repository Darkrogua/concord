"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

type UserHit = { id: string; name: string; email: string; signatureId?: string };
type Group = { id: string; name: string; users: { id: string; name: string }[] };
type Agreement = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  deadline: string;
  publishDate?: string | null;
  project?: { id: string } | null;
  sections: {
    id: string;
    name: string;
    showResultsBeforeVote: boolean;
    participantsSeeEachOther: boolean;
    participants: { userId: string; user: { name: string; email: string } }[];
    blocks: {
      id: string;
      type: string;
      title?: string | null;
      content: Record<string, unknown>;
      files?: { id: string; name: string }[];
    }[];
  }[];
};

const BLOCKS = [
  ["text", "Текст"],
  ["links", "Ссылки"],
  ["files", "Файлы"],
  ["gallery", "Галерея"],
  ["code", "Код"],
];

export default function EditAgreementPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<Agreement | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<UserHit[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeSection, setActiveSection] = useState<string | null>(null);

  async function load() {
    const data = await api<{ data: Agreement }>(`/api/agreements/${id}`);
    setItem(data.data);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    api<{ data: Group[] }>("/api/user-groups").then((data) => setGroups(data.data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function saveMeta() {
    if (!item) return;
    await api(`/api/agreements/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: item.title,
        description: item.description,
        deadline: item.deadline,
        publishDate: item.publishDate,
      }),
    });
  }

  async function searchUsers() {
    const data = await api<{ data: UserHit[] }>(`/api/users/search?q=${encodeURIComponent(query)}`);
    setHits(data.data);
  }

  if (!item) return <div className="page">{error || "Загрузка…"}</div>;

  return (
    <div>
      <header className="header">
        <button className="btn btn-ghost" onClick={() => router.push(`/agreements/${id}`)}>Назад</button>
        <div className="brand">Редактор</div>
      </header>
      <div className="page stack">
        {item.status === "draft" ? (
          <div className="card">
            <label className="field"><span>Название</span><input className="input" value={item.title} onChange={(e) => setItem({ ...item, title: e.target.value })} /></label>
            <label className="field"><span>Описание</span><textarea className="textarea" value={item.description || ""} onChange={(e) => setItem({ ...item, description: e.target.value })} /></label>
            <label className="field"><span>Дедлайн</span><input className="input" type="datetime-local" value={toLocal(item.deadline)} onChange={(e) => setItem({ ...item, deadline: new Date(e.target.value).toISOString() })} /></label>
            <label className="field"><span>Дата публикации</span><input className="input" type="datetime-local" value={item.publishDate ? toLocal(item.publishDate) : ""} onChange={(e) => setItem({ ...item, publishDate: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
            <button className="btn btn-secondary" onClick={() => saveMeta().catch((err) => setError(err.message))}>Сохранить параметры</button>
          </div>
        ) : (
          <p className="muted">После запуска можно корректировать разделы. Голоса по изменённому разделу сбрасываются.</p>
        )}

        {item.sections.map((section) => (
          <section key={section.id} className="card stack">
            <input className="input" value={section.name} onChange={(e) => setItem({
              ...item,
              sections: item.sections.map((row) => row.id === section.id ? { ...row, name: e.target.value } : row),
            })} onBlur={() => api(`/api/sections/${section.id}`, { method: "PUT", body: JSON.stringify({ name: section.name, showResultsBeforeVote: section.showResultsBeforeVote, participantsSeeEachOther: section.participantsSeeEachOther }) }).then(load)} />
            <label className="row"><input type="checkbox" checked={section.participantsSeeEachOther} onChange={(e) => api(`/api/sections/${section.id}`, { method: "PUT", body: JSON.stringify({ name: section.name, participantsSeeEachOther: e.target.checked, showResultsBeforeVote: section.showResultsBeforeVote }) }).then(load)} /> Участники видят друг друга</label>
            <label className="row"><input type="checkbox" checked={section.showResultsBeforeVote} onChange={(e) => api(`/api/sections/${section.id}`, { method: "PUT", body: JSON.stringify({ name: section.name, participantsSeeEachOther: section.participantsSeeEachOther, showResultsBeforeVote: e.target.checked }) }).then(load)} /> Показывать результаты до голосования</label>

            <div>
              <strong>Согласователи</strong>
              <div className="stack" style={{ marginTop: 8 }}>
                {section.participants.map((participant) => (
                  <div key={participant.userId} className="spread">
                    <span>{participant.user.name} · {participant.user.email}</span>
                    <button className="btn btn-ghost" onClick={() => api(`/api/sections/${section.id}/participants/${participant.userId}`, { method: "DELETE" }).then(load)}>Убрать</button>
                  </div>
                ))}
              </div>
              <div className="row" style={{ marginTop: 8 }}>
                <input className="input" placeholder="Поиск пользователя" value={query} onChange={(e) => setQuery(e.target.value)} />
                <button className="btn btn-secondary" onClick={() => { setActiveSection(section.id); searchUsers(); }}>Найти</button>
              </div>
              {activeSection === section.id ? hits.map((hit) => (
                <button key={hit.id} className="btn btn-ghost" onClick={() => api(`/api/sections/${section.id}/participants`, { method: "POST", body: JSON.stringify({ participants: [{ userId: hit.id, signatureId: hit.signatureId }] }) }).then(load)}>
                  Добавить: {hit.name}
                </button>
              )) : null}
              <div className="row">
                {groups.map((group) => (
                  <button key={group.id} className="btn btn-secondary" onClick={() => api(`/api/sections/${section.id}/participants/bulk`, { method: "POST", body: JSON.stringify({ userGroupId: group.id }) }).then(load)}>
                    Группа: {group.name}
                  </button>
                ))}
              </div>
            </div>

            {section.blocks.map((block) => (
              <div key={block.id} className="card">
                <div className="spread">
                  <strong>{BLOCKS.find((item) => item[0] === block.type)?.[1]}</strong>
                  <button className="btn btn-ghost" onClick={() => api(`/api/blocks/${block.id}`, { method: "DELETE" }).then(load)}>Удалить</button>
                </div>
                <input className="input" placeholder="Заголовок" value={block.title || ""} onChange={(e) => {
                  block.title = e.target.value;
                  setItem({ ...item });
                }} />
                {block.type === "text" || block.type === "code" ? (
                  <textarea className="textarea" value={String(block.content.body || "")} onChange={(e) => { block.content.body = e.target.value; setItem({ ...item }); }} />
                ) : null}
                <button className="btn btn-secondary" onClick={() => api(`/api/blocks/${block.id}`, { method: "PUT", body: JSON.stringify({ title: block.title, content: block.content }) }).then(load)}>Сохранить блок</button>
                {block.type === "links" ? (
                  <LinksEditor block={block} onSave={() => api(`/api/blocks/${block.id}`, { method: "PUT", body: JSON.stringify({ title: block.title, content: block.content }) }).then(load)} />
                ) : null}
                {block.type === "gallery" ? (
                  <GalleryEditor block={block} onSave={() => api(`/api/blocks/${block.id}`, { method: "PUT", body: JSON.stringify({ title: block.title, content: block.content }) }).then(load)} onUpload={async (file) => {
                    const form = new FormData();
                    form.append("file", file);
                    await api(`/api/blocks/${block.id}/files`, { method: "POST", body: form });
                    await load();
                  }} />
                ) : null}
                {block.type === "files" || block.type === "gallery" ? (
                  <div className="stack">
                    {(block.files || []).map((file) => (
                      <div key={file.id} className="spread">
                        <a href={`/api/files/${file.id}`}>{file.name}</a>
                        <button className="btn btn-ghost" onClick={() => api(`/api/files/${file.id}`, { method: "DELETE" }).then(load)}>Удалить</button>
                      </div>
                    ))}
                    <input type="file" onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const form = new FormData();
                      form.append("file", file);
                      await api(`/api/blocks/${block.id}/files`, { method: "POST", body: form });
                      await load();
                    }} />
                  </div>
                ) : null}
              </div>
            ))}

            <div className="row">
              {BLOCKS.map(([type, label]) => (
                <button key={type} className="btn btn-secondary" onClick={() => api(`/api/sections/${section.id}/blocks`, { method: "POST", body: JSON.stringify({ type }) }).then(load)}>+ {label}</button>
              ))}
            </div>
            <div className="row">
              {item.status === "draft" ? <button className="btn btn-ghost" onClick={() => api(`/api/sections/${section.id}/duplicate`, { method: "POST" }).then(load)}>Дублировать раздел</button> : null}
              {item.status === "draft" ? <button className="btn btn-danger" onClick={() => api(`/api/sections/${section.id}`, { method: "DELETE" }).then(load)}>Удалить раздел</button> : null}
            </div>
          </section>
        ))}

        {error ? <p className="error">{error}</p> : null}
        <div className="row">
          {item.status === "draft" ? <button className="btn btn-secondary" onClick={() => api(`/api/agreements/${id}/sections`, { method: "POST", body: JSON.stringify({ name: `Раздел ${item.sections.length + 1}` }) }).then(load)}>Добавить раздел</button> : null}
          {item.status === "draft" ? <button className="btn btn-primary" onClick={async () => {
            try {
              await saveMeta();
              await api(`/api/agreements/${id}/publish`, { method: "POST" });
              router.push(`/agreements/${id}`);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Не удалось запустить");
            }
          }}>Запустить</button> : null}
        </div>
      </div>
    </div>
  );
}

function LinksEditor({ block, onSave }: { block: Agreement["sections"][0]["blocks"][0]; onSave: () => void }) {
  const links = (block.content.links as { title: string; url: string }[]) || [];
  return (
    <div className="stack">
      {links.map((link, index) => (
        <div key={index} className="row">
          <input className="input" placeholder="Название" value={link.title} onChange={(e) => { link.title = e.target.value; }} onBlur={onSave} />
          <input className="input" placeholder="https://" value={link.url} onChange={(e) => { link.url = e.target.value; }} onBlur={onSave} />
        </div>
      ))}
      <button className="btn btn-secondary" onClick={() => { links.push({ title: "", url: "" }); block.content.links = links; onSave(); }}>Добавить ссылку</button>
    </div>
  );
}

function GalleryEditor({ block, onSave }: { block: Agreement["sections"][0]["blocks"][0]; onSave: () => void; onUpload: (file: File) => void }) {
  const items = (block.content.items as { url: string; caption: string }[]) || [];
  return (
    <div className="stack">
      {items.map((item, index) => (
        <div key={index} className="row">
          <input className="input" placeholder="URL изображения" value={item.url} onChange={(e) => { item.url = e.target.value; }} onBlur={onSave} />
          <input className="input" placeholder="Подпись" value={item.caption} onChange={(e) => { item.caption = e.target.value; }} onBlur={onSave} />
        </div>
      ))}
      <button className="btn btn-secondary" onClick={() => { items.push({ url: "", caption: "" }); block.content.items = items; onSave(); }}>Добавить изображение по ссылке</button>
    </div>
  );
}

function toLocal(value: string) {
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
