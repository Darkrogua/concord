"use client";

import { DateTimePicker, dateRangeError } from "@/components/DatePicker";
import { toUserInput, userNow, fromUserInput, isPublicationAfterDeadline, PUBLICATION_ORDER_ERROR } from "@/lib/timezone";
import { useUserTimezone } from "@/lib/timezone-client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { IconCheck, IconChevronLeft, IconPlus, IconSearch, IconTrash } from "@/components/Icons";
import { UserAvatar } from "@/components/UserAvatar";
import { ToastStack } from "@/components/Toast";
import { AgreementHistory } from "@/components/AgreementHistory";

type UserHit = { id: string; name: string; email: string; photo?: string | null; signatureId?: string };
type Group = { id: string; name: string; users: { id: string; name: string; photo?: string | null }[] };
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
    participants: { userId: string; photo?: string | null; user: { name: string; email: string; photo?: string | null } }[];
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
] as const;

export default function EditAgreementPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [item, setItem] = useState<Agreement | null>(null);
  const [originalDates, setOriginalDates] = useState<{ deadline: string; publishDate?: string | null } | null>(null);
  const [, setClock] = useState(0);
  useUserTimezone();

  useEffect(() => {
    const timer = setInterval(() => setClock((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<UserHit[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [pendingDeletes, setPendingDeletes] = useState<{ id: string; until: number }[]>([]);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const pendingRef = useRef<{ id: string; until: number }[]>([]);
  const flushedRef = useRef(new Set<string>());

  function setPending(next: { id: string; until: number }[]) {
    pendingRef.current = next;
    setPendingDeletes(next);
  }

  function deleteSectionNow(sectionId: string, keepalive = false) {
    if (flushedRef.current.has(sectionId)) return Promise.resolve();
    flushedRef.current.add(sectionId);
    return fetch("/api/sections/" + sectionId, {
      method: "DELETE",
      credentials: "include",
      keepalive,
    }).then(async (response) => {
      if (!response.ok) {
        flushedRef.current.delete(sectionId);
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Не удалось удалить раздел");
      }
    });
  }

  function flushPendingDeletes() {
    const ids = pendingRef.current.map((item) => item.id);
    pendingRef.current = [];
    for (const sectionId of ids) {
      deleteSectionNow(sectionId, true).catch(() => {});
    }
  }

  useEffect(() => {
    const onHide = () => flushPendingDeletes();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      flushPendingDeletes();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (pendingDeletes.length === 0) return;
    const timer = setInterval(() => setNowTick(Date.now()), 250);
    return () => clearInterval(timer);
  }, [pendingDeletes.length]);

  useEffect(() => {
    const due = pendingDeletes.filter((item) => item.until <= nowTick);
    if (due.length === 0) return;
    setPending(pendingDeletes.filter((item) => item.until > nowTick));
    for (const item of due) {
      deleteSectionNow(item.id)
        .then(() => load())
        .catch((err) => {
          setError(err instanceof Error ? err.message : "Не удалось удалить раздел");
          load().catch(() => {});
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowTick, pendingDeletes]);

  function sectionHasContent(section: Agreement["sections"][number]) {
    const defaultName = /^Раздел \d+$/.test(section.name.trim());
    return !defaultName || section.blocks.length > 0 || section.participants.length > 0;
  }

  async function requestDeleteSection(section: Agreement["sections"][number]) {
    setError("");
    if (!sectionHasContent(section)) {
      try {
        await api("/api/sections/" + section.id, { method: "DELETE" });
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Не удалось удалить раздел");
      }
      return;
    }
    if (pendingRef.current.some((item) => item.id === section.id)) return;
    setNowTick(Date.now());
    setPending([...pendingRef.current, { id: section.id, until: Date.now() + 5000 }]);
  }

  function undoDeleteSection(sectionId: string) {
    setPending(pendingRef.current.filter((item) => item.id !== sectionId));
  }

  async function load() {
    const data = await api<{ data: Agreement }>(`/api/agreements/${id}`);
    setItem(data.data);
    setOriginalDates({ deadline: data.data.deadline, publishDate: data.data.publishDate });
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
    api<{ data: Group[] }>("/api/user-groups")
      .then((data) => setGroups(data.data))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const now = userNow();
  const deadlineLocal = item?.deadline ? toUserInput(item.deadline) : "";
  const publishLocal = item?.publishDate ? toUserInput(item.publishDate) : "";
  const deadlineMin = publishLocal && publishLocal > now ? publishLocal : now;
  const orderError = item && isPublicationAfterDeadline(item.deadline, item.publishDate) ? PUBLICATION_ORDER_ERROR : "";
  const deadlinePastError = item && item.deadline !== originalDates?.deadline ? dateRangeError(deadlineLocal, now) : "";
  const publishRangeError = item && item.publishDate && (item.publishDate !== originalDates?.publishDate || item.deadline !== originalDates?.deadline)
    ? dateRangeError(publishLocal, item.publishDate !== originalDates?.publishDate ? now : undefined, deadlineLocal || undefined)
    : "";
  const publicationError = orderError || publishRangeError;
  const datesInvalid = Boolean(publicationError || deadlinePastError);

  async function saveMeta() {
    if (!item) return;
    if (publicationError || deadlinePastError) throw new Error(publicationError || deadlinePastError);
    await api(`/api/agreements/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: item.title,
        description: item.description,
        deadline: item.deadline,
        publishDate: item.publishDate,
      }),
    });
    setSavedNotice("Параметры сохранены");
    setTimeout(() => setSavedNotice(""), 2000);
  }

  async function searchUsers() {
    const data = await api<{ data: UserHit[] }>(`/api/users/search?q=${encodeURIComponent(query)}`);
    setHits(data.data);
  }

  if (!item) {
    return (
      <div className="page" style={{ paddingTop: 40, textAlign: "center" }}>
        {error ? <p className="error">{error}</p> : <p className="muted">Загрузка редактора…</p>}
      </div>
    );
  }

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => router.push(`/agreements/${id}`)}
              aria-label="Назад"
            >
              <IconChevronLeft size={22} />
            </button>
            <h1 className="header-title">Редактор согласования</h1>
          </div>
          <div className="row editor-header-actions" style={{ gap: 8, flexShrink: 0 }}>
          <AgreementHistory agreementId={id} onRestored={() => load()} />
          {item.status === "draft" ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={datesInvalid}
              onClick={async () => {
                try {
                  await saveMeta();
                  await api(`/api/agreements/${id}/publish`, { method: "POST" });
                  router.push(`/agreements/${id}`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Не удалось запустить");
                }
              }}
            >
              <IconCheck size={16} /> Запустить
            </button>
          ) : null}
          </div>
        </div>
      </header>

      <div className="page stack">
        {savedNotice ? <div className="success-box">{savedNotice}</div> : null}
        {error ? <p className="error">{error}</p> : null}

        {item.status === "draft" ? (
          <div className="card stack-sm">
            <strong style={{ fontSize: 16 }}>Параметры согласования</strong>
            <label className="field">
              <span>Название</span>
              <input
                className="input"
                value={item.title}
                onChange={(e) => setItem({ ...item, title: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Описание</span>
              <textarea
                className="textarea"
                value={item.description || ""}
                onChange={(e) => setItem({ ...item, description: e.target.value })}
              />
            </label>
            <div className="row">
              <div className="field" style={{ flex: 1, minWidth: 210 }}>
                <span>Дедлайн</span>
                <DateTimePicker
                  aria-label="Дедлайн"
                  value={deadlineLocal}
                  minDate={deadlineMin}
                  error={deadlinePastError}
                  onChange={(value) => setItem({ ...item, deadline: value ? fromUserInput(value) : "" })}
                />
              </div>
              <div className="field" style={{ flex: 1, minWidth: 210 }}>
                <span>Отложенная публикация (необязательно)</span>
                <DateTimePicker
                  aria-label="Отложенная публикация (необязательно)"
                  value={publishLocal}
                  minDate={now}
                  maxDate={deadlineLocal || undefined}
                  error={publicationError}
                  onChange={(value) =>
                    setItem({ ...item, publishDate: value ? fromUserInput(value) : null })
                  }
                />
              </div>
            </div>
            <div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={datesInvalid}
                onClick={() => saveMeta().catch((err) => setError(err.message))}
              >
                Сохранить параметры
              </button>
            </div>
          </div>
        ) : (
          <div className="card card-tint">
            <strong style={{ fontSize: 15 }}>Согласование уже запущено</strong>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
              Вы можете корректировать разделы, но изменение содержимого раздела сбросит текущие голоса в нём.
            </p>
          </div>
        )}

        {/* Sections */}
        {item.sections.filter((section) => !pendingDeletes.some((pending) => pending.id === section.id)).map((section, sIdx) => (
          <div key={section.id} className="section-strip-card">
            <div className="section-strip-header">
              <span className="section-strip-title">Раздел {sIdx + 1}</span>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => requestDeleteSection(section)}
              >
                <IconTrash size={14} /> Удалить раздел
              </button>
            </div>

            <div className="section-strip-body stack">
              <div className="row">
                <input
                  className="input"
                  style={{ flex: 1 }}
                  value={section.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setItem({
                      ...item,
                      sections: item.sections.map((s) => (s.id === section.id ? { ...s, name } : s)),
                    });
                  }}
                  onBlur={() =>
                    api(`/api/sections/${section.id}`, {
                      method: "PUT",
                      body: JSON.stringify({
                        name: section.name,
                        showResultsBeforeVote: section.showResultsBeforeVote,
                        participantsSeeEachOther: section.participantsSeeEachOther,
                      }),
                    })
                  }
                />
              </div>

              <div className="row" style={{ gap: 16 }}>
                <label className="row" style={{ gap: 8, fontSize: 13, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={section.showResultsBeforeVote}
                    onChange={async (e) => {
                      await api(`/api/sections/${section.id}`, {
                        method: "PUT",
                        body: JSON.stringify({
                          name: section.name,
                          showResultsBeforeVote: e.target.checked,
                          participantsSeeEachOther: section.participantsSeeEachOther,
                        }),
                      });
                      await load();
                    }}
                  />
                  Показывать итоги до голоса
                </label>
                <label className="row" style={{ gap: 8, fontSize: 13, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={section.participantsSeeEachOther}
                    onChange={async (e) => {
                      await api(`/api/sections/${section.id}`, {
                        method: "PUT",
                        body: JSON.stringify({
                          name: section.name,
                          showResultsBeforeVote: section.showResultsBeforeVote,
                          participantsSeeEachOther: e.target.checked,
                        }),
                      });
                      await load();
                    }}
                  />
                  Участники видят друг друга
                </label>
              </div>

              {/* Participants */}
              <div className="stack-sm" style={{ padding: 12, borderRadius: 12, background: "var(--concord-bg)" }}>
                <strong style={{ fontSize: 13 }}>Участники раздела ({section.participants.length})</strong>
                <div className="row">
                  {section.participants.map((p) => (
                    <span
                      key={p.userId}
                      className="row"
                      style={{
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 999,
                        background: "var(--concord-surface)",
                        border: "1px solid var(--concord-border)",
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      <UserAvatar
                        name={p.user.name}
                        photo={p.photo ?? p.user.photo}
                        className="avatar-circle"
                        style={{ width: 22, height: 22, fontSize: 10 }}
                      />
                      {p.user.name}
                      <button
                        type="button"
                        style={{ background: "none", border: 0, cursor: "pointer", color: "var(--concord-red)", padding: 0 }}
                        onClick={async () => {
                          await api(`/api/sections/${section.id}/participants`, {
                            method: "DELETE",
                            body: JSON.stringify({ userId: p.userId }),
                          });
                          await load();
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {section.participants.length === 0 ? (
                    <span className="muted" style={{ fontSize: 13 }}>Пока никто не назначен</span>
                  ) : null}
                </div>

                <div className="row">
                  <input
                    className="input"
                    style={{ flex: 1, padding: "8px 12px", fontSize: 14 }}
                    placeholder="Найти участника по имени или email"
                    value={activeSection === section.id ? query : ""}
                    onFocus={() => setActiveSection(section.id)}
                    onChange={(e) => {
                      setActiveSection(section.id);
                      setQuery(e.target.value);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && searchUsers()}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setActiveSection(section.id);
                      searchUsers();
                    }}
                  >
                    <IconSearch size={15} /> Найти
                  </button>
                </div>

                {activeSection === section.id && hits.length > 0 ? (
                  <div className="row">
                    {hits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          await api(`/api/sections/${section.id}/participants`, {
                            method: "POST",
                            body: JSON.stringify({ userId: hit.id, signatureId: hit.signatureId }),
                          });
                          await load();
                        }}
                      >
                        <UserAvatar name={hit.name} photo={hit.photo} className="avatar-circle" style={{ width: 20, height: 20, fontSize: 10 }} /> {hit.name}
                      </button>
                    ))}
                  </div>
                ) : null}

                {groups.length > 0 ? (
                  <div className="row">
                    <span className="muted" style={{ fontSize: 12 }}>Добавить группу:</span>
                    {groups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          for (const u of g.users) {
                            await api(`/api/sections/${section.id}/participants`, {
                              method: "POST",
                              body: JSON.stringify({ userId: u.id }),
                            }).catch(() => {});
                          }
                          await load();
                        }}
                      >
                        + {g.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Blocks inside section */}
              {section.blocks.map((block) => (
                <div key={block.id} className="card card-compact stack-sm">
                  <div className="spread">
                    <span className="badge badge-awaiting">
                      {BLOCKS.find(([t]) => t === block.type)?.[1] || block.type}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={async () => {
                        await api(`/api/blocks/${block.id}`, { method: "DELETE" });
                        await load();
                      }}
                    >
                      <IconTrash size={14} /> Удалить
                    </button>
                  </div>

                  <input
                    className="input"
                    placeholder="Заголовок блока"
                    defaultValue={block.title || ""}
                    onBlur={(e) =>
                      api(`/api/blocks/${block.id}`, {
                        method: "PUT",
                        body: JSON.stringify({ title: e.target.value, content: block.content }),
                      })
                    }
                  />

                  {block.type === "text" ? (
                    <textarea
                      className="textarea"
                      placeholder="Текст в Markdown…"
                      defaultValue={String(block.content.markdown || "")}
                      onBlur={(e) =>
                        api(`/api/blocks/${block.id}`, {
                          method: "PUT",
                          body: JSON.stringify({ title: block.title, content: { markdown: e.target.value } }),
                        })
                      }
                    />
                  ) : null}

                  {block.type === "code" ? (
                    <textarea
                      className="textarea"
                      placeholder="Фрагмент кода…"
                      style={{ fontFamily: "monospace" }}
                      defaultValue={String(block.content.code || "")}
                      onBlur={(e) =>
                        api(`/api/blocks/${block.id}`, {
                          method: "PUT",
                          body: JSON.stringify({ title: block.title, content: { code: e.target.value } }),
                        })
                      }
                    />
                  ) : null}

                  {block.type === "links" ? (
                    <LinksEditor
                      block={block}
                      onSave={() =>
                        api(`/api/blocks/${block.id}`, {
                          method: "PUT",
                          body: JSON.stringify({ title: block.title, content: block.content }),
                        })
                      }
                    />
                  ) : null}

                  {(block.type === "files" || block.type === "gallery") ? (
                    <div className="stack-sm">
                      {block.type === "gallery" ? (
                        <GalleryEditor
                          block={block}
                          onSave={() =>
                            api(`/api/blocks/${block.id}`, {
                              method: "PUT",
                              body: JSON.stringify({ title: block.title, content: block.content }),
                            })
                          }
                          onUpload={async (file) => {
                            const form = new FormData();
                            form.append("file", file);
                            await api(`/api/blocks/${block.id}/files`, { method: "POST", body: form });
                            await load();
                          }}
                        />
                      ) : null}
                      <input
                        type="file"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const form = new FormData();
                          form.append("file", file);
                          await api(`/api/blocks/${block.id}/files`, { method: "POST", body: form });
                          await load();
                        }}
                      />
                      {(block.files || []).map((f) => (
                        <div key={f.id} className="muted" style={{ fontSize: 13 }}>📎 {f.name}</div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}

              {/* Add block buttons */}
              <div className="row">
                {BLOCKS.map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={async () => {
                      await api(`/api/sections/${section.id}/blocks`, {
                        method: "POST",
                        body: JSON.stringify({ type, title: "", content: {} }),
                      });
                      await load();
                    }}
                  >
                    <IconPlus size={14} /> {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}

        {/* Bottom action bar */}
        <div className="spread editor-bottom-actions" style={{ paddingTop: 6 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={async () => {
              await api(`/api/agreements/${id}/sections`, {
                method: "POST",
                body: JSON.stringify({ name: `Раздел ${item.sections.length + 1}` }),
              });
              await load();
            }}
          >
            <IconPlus size={16} /> Добавить раздел
          </button>

          {item.status === "draft" ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  await saveMeta();
                  await api(`/api/agreements/${id}/publish`, { method: "POST" });
                  router.push(`/agreements/${id}`);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Не удалось запустить");
                }
              }}
            >
              <IconCheck size={16} /> Запустить согласование
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => router.push(`/agreements/${id}`)}>
              Готово
            </button>
          )}
        </div>
      </div>
      <ToastStack
        items={pendingDeletes.map((pending) => ({
          id: pending.id,
          message: "Раздел удалён",
          seconds: Math.max(0, Math.ceil((pending.until - nowTick) / 1000)),
          actionLabel: "Отменить",
          onAction: () => undoDeleteSection(pending.id),
        }))}
      />
    </div>
  );
}

function LinksEditor({ block, onSave }: { block: Agreement["sections"][0]["blocks"][0]; onSave: () => void }) {
  const links = (block.content.links as { title: string; url: string }[]) || [];
  return (
    <div className="stack-sm">
      {links.map((link, index) => (
        <div key={index} className="row">
          <input className="input" style={{ flex: 1 }} placeholder="Название" defaultValue={link.title} onChange={(e) => { link.title = e.target.value; }} onBlur={onSave} />
          <input className="input" style={{ flex: 1 }} placeholder="https://" defaultValue={link.url} onChange={(e) => { link.url = e.target.value; }} onBlur={onSave} />
        </div>
      ))}
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { links.push({ title: "", url: "" }); block.content.links = links; onSave(); }}>
        Добавить ссылку
      </button>
    </div>
  );
}

function GalleryEditor({ block, onSave }: { block: Agreement["sections"][0]["blocks"][0]; onSave: () => void; onUpload: (file: File) => void }) {
  const items = (block.content.items as { url: string; caption: string }[]) || [];
  return (
    <div className="stack-sm">
      {items.map((item, index) => (
        <div key={index} className="row">
          <input className="input" style={{ flex: 1 }} placeholder="URL изображения" defaultValue={item.url} onChange={(e) => { item.url = e.target.value; }} onBlur={onSave} />
          <input className="input" style={{ flex: 1 }} placeholder="Подпись" defaultValue={item.caption} onChange={(e) => { item.caption = e.target.value; }} onBlur={onSave} />
        </div>
      ))}
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { items.push({ url: "", caption: "" }); block.content.items = items; onSave(); }}>
        Добавить изображение по ссылке
      </button>
    </div>
  );
}
