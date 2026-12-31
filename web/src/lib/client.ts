import { getUserTimezone } from "./timezone";

export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...options, headers, credentials: "include" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Ошибка запроса");
  }
  return data as T;
}

export function formatDate(value?: string | Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("ru-RU", {
    timeZone: getUserTimezone(),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(value?: string | Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("ru-RU", {
    timeZone: getUserTimezone(),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function shortAgreementCode(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 900;
  }
  return `#${100 + Math.abs(hash)}`;
}

export function deadlineUrgency(deadline?: string | Date | null, status?: string): {
  tone: "normal" | "urgent" | "overdue" | "closed";
  label: string;
} {
  if (status === "completed" || status === "archived" || status === "deleted") {
    return { tone: "closed", label: "(закрыто)" };
  }
  if (status === "expired") {
    return { tone: "overdue", label: "(Просрочено)" };
  }
  if (!deadline) return { tone: "normal", label: "" };
  const diffMs = new Date(deadline).getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days < 0) return { tone: "overdue", label: "(Просрочено)" };
  if (days === 0) return { tone: "urgent", label: "(сегодня)" };
  if (days <= 5) return { tone: "urgent", label: `(${days} ${pluralDays(days)})` };
  return { tone: "normal", label: `(${days} ${pluralDays(days)})` };
}

function pluralDays(n: number) {
  const abs = Math.abs(n) % 100;
  const mod = abs % 10;
  if (abs > 10 && abs < 20) return "дней";
  if (mod === 1) return "день";
  if (mod >= 2 && mod <= 4) return "дня";
  return "дней";
}

export function initials(name?: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function monthLabel(value?: string | Date | null) {
  if (!value) return "Без даты";
  const d = new Date(value);
  const s = d.toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: getUserTimezone() });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
