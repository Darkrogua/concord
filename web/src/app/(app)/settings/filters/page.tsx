"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "@/lib/client";
import { ToastStack } from "@/components/Toast";
import { IconChevronLeft } from "@/components/Icons";

type Group = {
  id: string;
  name: string;
  slug: string | null;
  isDefault: boolean;
  isHidden: boolean;
  order: number;
};

type Pending = { group: Group; until: number };

function SortableCard({
  group,
  index,
  total,
  onMove,
  onToggle,
  onRename,
  onDelete,
}: {
  group: Group;
  index: number;
  total: number;
  onMove: (index: number, direction: -1 | 1) => void;
  onToggle: (group: Group) => void;
  onRename: (group: Group, name: string) => void;
  onDelete: (group: Group) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: group.id });
  const [name, setName] = useState(group.name);
  useEffect(() => setName(group.name), [group.name]);
  const system = group.isDefault || Boolean(group.slug);
  return (
    <div
      ref={setNodeRef}
      className="filter-group-card"
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.7 : 1 }}
    >
      <button type="button" className="filter-group-handle" aria-label="Перетащить" {...attributes} {...listeners}>
        ≡
      </button>
      <div className="filter-group-main">
        <input
          className="input"
          value={name}
          aria-label="Название группы"
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            const next = name.trim();
            if (next && next !== group.name) onRename(group, next);
            else setName(group.name);
          }}
        />
        <div className="filter-group-meta">
          {system ? <span className="badge badge-draft">системная</span> : <span className="muted">своя</span>}
          {group.isHidden ? <span className="muted">скрыта</span> : null}
        </div>
      </div>
      <div className="filter-group-actions">
        <button type="button" className="btn btn-ghost btn-sm" disabled={index === 0} onClick={() => onMove(index, -1)} aria-label="Выше">↑</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={index === total - 1} onClick={() => onMove(index, 1)} aria-label="Ниже">↓</button>
        <label className="filter-group-visibility">
          <input type="checkbox" checked={!group.isHidden} onChange={() => onToggle(group)} />
          <span>Показывать</span>
        </label>
        <Link href={"/settings/filters/" + group.id} className="btn btn-secondary btn-sm">Изменить</Link>
        {system ? null : (
          <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(group)}>Удалить</button>
        )}
      </div>
    </div>
  );
}

export default function FilterGroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const pendingRef = useRef<Pending[]>([]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function setPendingBoth(next: Pending[]) {
    pendingRef.current = next;
    setPending(next);
  }

  async function load() {
    const data = await api<{ data: Group[] }>("/api/agreement-groups");
    const hidden = new Set(pendingRef.current.map((item) => item.group.id));
    setGroups(data.data.filter((group) => !hidden.has(group.id)));
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Не удалось загрузить группы"));
  }, []);

  function flushPending() {
    const items = pendingRef.current;
    pendingRef.current = [];
    for (const item of items) {
      fetch("/api/agreement-groups/" + item.group.id, { method: "DELETE", credentials: "include", keepalive: true }).catch(() => {});
    }
  }

  useEffect(() => {
    const onHide = () => flushPending();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      flushPending();
    };
  }, []);

  useEffect(() => {
    if (pending.length === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [pending.length]);

  useEffect(() => {
    const due = pending.filter((item) => item.until <= now);
    if (due.length === 0) return;
    setPendingBoth(pending.filter((item) => item.until > now));
    for (const item of due) {
      api("/api/agreement-groups/" + item.group.id, { method: "DELETE" }).catch((err) => {
        setError(err instanceof Error ? err.message : "Не удалось удалить группу");
        load().catch(() => {});
      });
    }
  }, [now, pending]);

  async function saveOrder(next: Group[]) {
    setGroups(next);
    try {
      const pendingIds = pendingRef.current.map((item) => item.group.id);
      const data = await api<{ data: Group[] }>("/api/agreement-groups/reorder", {
        method: "PUT",
        body: JSON.stringify({ ids: [...next.map((group) => group.id), ...pendingIds] }),
      });
      const hidden = new Set(pendingRef.current.map((item) => item.group.id));
      setGroups(data.data.filter((group) => !hidden.has(group.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить порядок");
      await load();
    }
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = groups.findIndex((group) => group.id === active.id);
    const to = groups.findIndex((group) => group.id === over.id);
    if (from < 0 || to < 0) return;
    saveOrder(arrayMove(groups, from, to)).catch(() => {});
  }

  function move(index: number, direction: -1 | 1) {
    const to = index + direction;
    if (to < 0 || to >= groups.length) return;
    saveOrder(arrayMove(groups, index, to)).catch(() => {});
  }

  async function toggle(group: Group) {
    setError("");
    try {
      await api("/api/agreement-groups/" + group.id, {
        method: "PATCH",
        body: JSON.stringify({ isHidden: !group.isHidden }),
      });
      setGroups((prev) => prev.map((item) => (item.id === group.id ? { ...item, isHidden: !item.isHidden } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось изменить видимость");
    }
  }

  async function rename(group: Group, name: string) {
    setError("");
    try {
      await api("/api/agreement-groups/" + group.id, { method: "PATCH", body: JSON.stringify({ name }) });
      setGroups((prev) => prev.map((item) => (item.id === group.id ? { ...item, name } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось переименовать");
    }
  }

  function requestDelete(group: Group) {
    setGroups((prev) => prev.filter((item) => item.id !== group.id));
    setNow(Date.now());
    setPendingBoth([...pendingRef.current, { group, until: Date.now() + 5000 }]);
  }

  function undo(id: string) {
    const item = pendingRef.current.find((entry) => entry.group.id === id);
    setPendingBoth(pendingRef.current.filter((entry) => entry.group.id !== id));
    if (item) {
      setGroups((prev) => [...prev, item.group].sort((a, b) => a.order - b.order));
    }
  }

  async function createGroup() {
    setError("");
    try {
      const data = await api<{ data: Group }>("/api/agreement-groups", {
        method: "POST",
        body: JSON.stringify({ name: "Новый фильтр", filters: { version: 1, conditions: [] } }),
      });
      window.location.href = "/settings/filters/" + data.data.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось создать группу");
    }
  }

  async function reset() {
    setError("");
    try {
      const data = await api<{ data: Group[] }>("/api/agreement-groups/reset", { method: "POST" });
      setGroups(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сбросить группы");
    }
  }

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <div className="row" style={{ gap: 8 }}>
            <Link href="/agreements" className="icon-btn" aria-label="Назад">
              <IconChevronLeft size={22} />
            </Link>
            <h1 className="header-title">Группы фильтров</h1>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => createGroup()}>Добавить фильтр</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => reset()}>Сбросить к стандартным</button>
          </div>
        </div>
      </header>
      <div className="page stack">
        {error ? <p className="error">{error}</p> : null}
        <p className="muted" style={{ margin: 0, fontSize: 13 }}>Перетащите карточку или используйте стрелки, чтобы изменить порядок вкладок.</p>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={groups.map((group) => group.id)} strategy={verticalListSortingStrategy}>
            <div className="stack-sm">
              {groups.map((group, index) => (
                <SortableCard
                  key={group.id}
                  group={group}
                  index={index}
                  total={groups.length}
                  onMove={move}
                  onToggle={toggle}
                  onRename={rename}
                  onDelete={requestDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>
      <ToastStack
        items={pending.map((item) => ({
          id: item.group.id,
          message: "Группа удалена",
          seconds: Math.max(0, Math.ceil((item.until - now) / 1000)),
          actionLabel: "Отменить",
          onAction: () => undo(item.group.id),
        }))}
      />
    </div>
  );
}
