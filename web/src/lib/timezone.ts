import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const DEFAULT_TIMEZONE = "Europe/Saratov";

export function isValidTimezone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 100) return false;
  if (value !== "UTC" && !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)+$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(value?: string | null) {
  return isValidTimezone(value) ? value : DEFAULT_TIMEZONE;
}

export function toZonedInput(value: string | Date | number, timezone: string = DEFAULT_TIMEZONE) {
  return format(new TZDate(new Date(value).getTime(), timezone), "yyyy-MM-dd'T'HH:mm");
}

export function fromZonedInput(value: string, timezone: string = DEFAULT_TIMEZONE) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) throw new Error("Некорректная дата и время");
  return new Date(new TZDate(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], timezone).getTime()).toISOString();
}

export function formatInTimezone(value: string | Date, timezone?: string | null, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat("ru-RU", { ...options, timeZone: normalizeTimezone(timezone) }).format(new Date(value));
}

export const PUBLICATION_ORDER_ERROR = "Отложенная публикация не должна быть позже дедлайна";

export function isPublicationAfterDeadline(deadline?: string | Date | null, publishDate?: string | Date | null) {
  if (!deadline || !publishDate) return false;
  return new Date(publishDate).getTime() > new Date(deadline).getTime();
}

let currentTimezone = DEFAULT_TIMEZONE;
const listeners = new Set<() => void>();

export function getUserTimezone() {
  return typeof window === "undefined" ? DEFAULT_TIMEZONE : currentTimezone;
}

export function setUserTimezone(value?: string | null) {
  if (typeof window === "undefined") return;
  const next = normalizeTimezone(value);
  if (next === currentTimezone) return;
  currentTimezone = next;
  listeners.forEach((listener) => listener());
}

export function subscribeTimezone(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function toUserInput(value: string | Date | number) {
  return toZonedInput(value, getUserTimezone());
}

export function userNow() {
  return toUserInput(Date.now());
}

export function fromUserInput(value: string) {
  return fromZonedInput(value, getUserTimezone());
}
