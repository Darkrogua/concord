"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { IconChevronLeft } from "@/components/Icons";

type Op = "is" | "not";
type Condition =
  | { type: "status"; op: Op; values: string[] }
  | { type: "participants"; op: Op; values: string[] }
  | { type: "author"; op: Op; values: string[] }
  | { type: "role"; values: string[] }
  | { type: "created"; preset: string; date?: string }
  | { type: "deadline"; preset: string; date?: string }
  | { type: "project"; op: Op; values: string[] }
  | { type: "favorite"; value: boolean };

type Group = { id: string; name: string; filters: unknown; slug: string | null; isDefault: boolean };

const CATEGORIES = [
  ["status", "Статус"],
  ["participants", "Участники"],
  ["author", "Автор"],
  ["role", "Моя роль"],
  ["created", "Дата создания"],
  ["deadline", "Дедлайн"],
  ["project", "Проект"],
  ["favorite", "Избранное"],
] as const;

const STATUSES = [
  ["draft", "Черновик"],
  ["scheduled", "Запланировано"],
  ["awaiting", "В работе"],
  ["approved", "Согласовано"],
  ["rejected", "Отклонено"],
  ["archived", "Архив"],
  ["trash", "Корзина"],
];

const CREATED = [
  ["today", "Сегодня"],
  ["yesterday", "Вчера"],
  ["7d", "Последние 7 дней"],
  ["30d", "Последние 30 дней"],
  ["before", "До даты"],
  ["after", "После даты"],
  ["on", "В день"],
];

const DEADLINE = [
  ["overdue", "Просрочен"],
  ["today", "Сегодня"],
  ["week", "На этой неделе"],
  ["before", "До даты"],
  ["after", "После даты"],
];

function labelOf(condition: Condition, people: Record<string, string>, projects: Record<string, string>) {
  if (condition.type === "status") {
    const names = condition.values.map((value) => STATUSES.find((item) => item[0] === value)?.[1] || value).join(", ");
    return "Статус " + (condition.op === "not" ? "не " : "") + names;
  }
  if (condition.type === "participants" || condition.type === "author") {
    const names = condition.values.map((id) => people[id] || id).join(", ");
    return (condition.type === "participants" ? "Участники " : "Автор ") + (condition.op === "not" ? "не " : "") + names;
  }
  if (condition.type === "role") {
    return "Моя роль: " + condition.values.map((value) => (value === "author" ? "я автор" : "я согласующий")).join(", ");
  }
  if (condition.type === "created") {
    const preset = CREATED.find((item) => item[0] === condition.preset)?.[1] || condition.preset;
    return "Создано: " + preset + (condition.date ? " " + condition.date : "");
  }
  if (condition.type === "deadline") {
    const preset = DEADLINE.find((item) => item[0] === condition.preset)?.[1] || condition.preset;
    return "Дедлайн: " + preset + (condition.date ? " " + condition.date : "");
  }
  if (condition.type === "project") {
    const names = condition.values.map((id) => projects[id] || id).join(", ");
    return "Проект " + (condition.op === "not" ? "не " : "") + names;
  }
  return condition.value ? "Избранное" : "Не избранное";
}

function initialConditions(filters: unknown): Condition[] {
  if (filters && typeof filters === "object" && (filters as { version?: number }).version === 1 && Array.isArray((filters as { conditions?: unknown }).conditions)) {
    return (filters as { conditions: Condition[] }).conditions;
  }
  return [];
}

export default function FilterEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [name, setName] = useState("");
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [legacy, setLegacy] = useState(false);
  const [conditionsDirty, setConditionsDirty] = useState(false);
  const [error, setError] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [op, setOp] = useState<Op>("is");
  const [values, setValues] = useState<string[]>([]);
  const [preset, setPreset] = useState("today");
  const [date, setDate] = useState("");
  const [favorite, setFavorite] = useState(true);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    api<{ data: Group[] }>("/api/agreement-groups").then((data) => {
      const group = data.data.find((item) => item.id === id);
      if (!group) {
        setError("Группа не найдена");
        return;
      }
      setName(group.name);
      setConditions(initialConditions(group.filters));
      setLegacy(!(group.filters && typeof group.filters === "object" && (group.filters as { version?: number }).version === 1));
    }).catch((err) => setError(err.message));
    api<{ data: { id: string; name: string }[] }>("/api/projects").then((data) => setProjects(data.data)).catch(() => {});
    api<{ user: { id: string; name: string } | null }>("/api/auth/me").then((data) => {
      if (data.user) setPeople((prev) => prev.some((item) => item.id === data.user!.id) ? prev : [...prev, { id: data.user!.id, name: data.user!.name }]);
    }).catch(() => {});
  }, [id]);

  const peopleMap = useMemo(() => Object.fromEntries(people.map((item) => [item.id, item.name])), [people]);
  const projectMap = useMemo(() => Object.fromEntries(projects.map((item) => [item.id, item.name])), [projects]);

  useEffect(() => {
    const filters = { version: 1, conditions };
    const timer = setTimeout(() => {
      api<{ data: { count: number } }>("/api/agreement-groups/preview", { method: "POST", body: JSON.stringify({ filters }) })
        .then((data) => setCount(data.data.count))
        .catch(() => setCount(null));
    }, 250);
    return () => clearTimeout(timer);
  }, [conditions]);

  function openCategory(next: string, index: number | null) {
    setCategory(next);
    setEditIndex(index);
    setPicker(true);
    setQuery("");
    const current = index === null ? null : conditions[index];
    setOp(current && "op" in current ? current.op : "is");
    setValues(current && "values" in current ? current.values : []);
    setPreset(current && "preset" in current ? current.preset : next === "deadline" ? "overdue" : "today");
    setDate(current && "date" in current && current.date ? current.date : "");
    setFavorite(current && current.type === "favorite" ? current.value : true);
  }

  function buildCondition(): Condition | null {
    if (!category) return null;
    if (category === "status" || category === "participants" || category === "author" || category === "project") {
      if (values.length === 0) return null;
      return { type: category, op, values } as Condition;
    }
    if (category === "role") {
      if (values.length === 0) return null;
      return { type: "role", values };
    }
    if (category === "created" || category === "deadline") {
      const needsDate = ["before", "after", "on"].includes(preset);
      if (needsDate && !date) return null;
      return { type: category, preset, ...(needsDate ? { date } : {}) } as Condition;
    }
    return { type: "favorite", value: favorite };
  }

  function applyCondition() {
    const condition = buildCondition();
    if (!condition) {
      setError("Заполните условие");
      return;
    }
    setError("");
    setConditions((prev) => {
      if (editIndex === null) return [...prev, condition];
      return prev.map((item, index) => (index === editIndex ? condition : item));
    });
    setConditionsDirty(true);
    setPicker(false);
    setCategory(null);
  }

  async function save() {
    setError("");
    try {
      await api("/api/agreement-groups/" + id, {
        method: "PATCH",
        body: JSON.stringify(legacy && !conditionsDirty ? { name } : { name, filters: { version: 1, conditions } }),
      });
      router.push("/settings/filters");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить");
    }
  }

  async function searchPeople(value: string) {
    setQuery(value);
    if (value.trim().length < 1) return;
    const data = await api<{ data: { id: string; name: string }[] }>("/api/users/search?q=" + encodeURIComponent(value.trim()));
    setPeople((prev) => {
      const map = new Map(prev.map((item) => [item.id, item]));
      for (const item of data.data) map.set(item.id, item);
      return [...map.values()];
    });
  }

  const categories = CATEGORIES.filter((item) => item[1].toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="row" style={{ gap: 8 }}>
            <Link href="/settings/filters" className="icon-btn" aria-label="Назад"><IconChevronLeft size={22} /></Link>
            <h1 className="header-title">{name || "Фильтр"}</h1>
          </div>
        </div>
      </header>
      <div className="page stack">
        {error ? <p className="error">{error}</p> : null}
        <label className="field">
          <span>Название фильтра</span>
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <div className="filter-chip-list">
          {conditions.map((condition, index) => (
            <span key={index} className="filter-chip">
              <button type="button" className="filter-chip-label" onClick={() => openCategory(condition.type, index)}>
                {labelOf(condition, peopleMap, projectMap)}
              </button>
              <button type="button" className="filter-chip-remove" aria-label="Удалить условие" onClick={() => { setConditionsDirty(true); setConditions((prev) => prev.filter((_, i) => i !== index)); }}>×</button>
            </span>
          ))}
        </div>
        <button type="button" className="btn btn-secondary filter-add" onClick={() => { setCategory(null); setPicker(true); setQuery(""); }}>
          + Добавить фильтр
        </button>
        <p className="muted">Найдено: {count === null ? "…" : count}</p>
        <button type="button" className="btn btn-primary" onClick={() => save()}>Сохранить</button>
      </div>

      {picker ? (
        <div className="history-backdrop filter-picker-backdrop" onClick={() => setPicker(false)}>
          <div className="filter-picker" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="Добавить фильтр">
            {!category ? (
              <>
                <strong>Добавить фильтр</strong>
                <input className="input" placeholder="Поиск категории" value={query} onChange={(event) => setQuery(event.target.value)} />
                <div className="stack-sm">
                  {categories.map(([value, label]) => (
                    <button key={value} type="button" className="popover-item" onClick={() => openCategory(value, null)}>{label}</button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCategory(null)}>Назад</button>
                <strong>{CATEGORIES.find((item) => item[0] === category)?.[1]}</strong>
                {category === "status" || category === "participants" || category === "author" || category === "project" ? (
                  <div className="stack-sm">
                    <label className="row"><input type="radio" checked={op === "is"} onChange={() => setOp("is")} /> это</label>
                    <label className="row"><input type="radio" checked={op === "not"} onChange={() => setOp("not")} /> не это</label>
                  </div>
                ) : null}
                {category === "status" ? STATUSES.map(([value, label]) => (
                  <label key={value} className="row"><input type="checkbox" checked={values.includes(value)} onChange={() => setValues((prev) => prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value])} /> {label}</label>
                )) : null}
                {category === "project" ? projects.map((project) => (
                  <label key={project.id} className="row"><input type="checkbox" checked={values.includes(project.id)} onChange={() => setValues((prev) => prev.includes(project.id) ? prev.filter((item) => item !== project.id) : [...prev, project.id])} /> {project.name}</label>
                )) : null}
                {category === "participants" || category === "author" ? (
                  <div className="stack-sm">
                    <input className="input" placeholder="Поиск" value={query} onChange={(event) => searchPeople(event.target.value).catch(() => {})} />
                    {people.map((person) => (
                      <label key={person.id} className="row"><input type="checkbox" checked={values.includes(person.id)} onChange={() => setValues((prev) => prev.includes(person.id) ? prev.filter((item) => item !== person.id) : [...prev, person.id])} /> {person.name}</label>
                    ))}
                  </div>
                ) : null}
                {category === "role" ? (
                  <>
                    <label className="row"><input type="checkbox" checked={values.includes("author")} onChange={() => setValues((prev) => prev.includes("author") ? prev.filter((item) => item !== "author") : [...prev, "author"])} /> Я автор</label>
                    <label className="row"><input type="checkbox" checked={values.includes("participant")} onChange={() => setValues((prev) => prev.includes("participant") ? prev.filter((item) => item !== "participant") : [...prev, "participant"])} /> Я согласующий</label>
                  </>
                ) : null}
                {category === "created" ? CREATED.map(([value, label]) => (
                  <label key={value} className="row"><input type="radio" checked={preset === value} onChange={() => setPreset(value)} /> {label}</label>
                )) : null}
                {category === "deadline" ? DEADLINE.map(([value, label]) => (
                  <label key={value} className="row"><input type="radio" checked={preset === value} onChange={() => setPreset(value)} /> {label}</label>
                )) : null}
                {(category === "created" || category === "deadline") && ["before", "after", "on"].includes(preset) ? (
                  <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
                ) : null}
                {category === "favorite" ? (
                  <>
                    <label className="row"><input type="radio" checked={favorite} onChange={() => setFavorite(true)} /> В избранном</label>
                    <label className="row"><input type="radio" checked={!favorite} onChange={() => setFavorite(false)} /> Не в избранном</label>
                  </>
                ) : null}
                <button type="button" className="btn btn-primary" onClick={() => applyCondition()}>Добавить</button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
