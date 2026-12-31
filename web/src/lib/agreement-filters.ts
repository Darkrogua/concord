import { z } from "zod";
import { TZDate } from "@date-fns/tz";
import type { Prisma } from "@prisma/client";
import { normalizeTimezone } from "./timezone";

export const STATUS_VALUES = ["draft", "scheduled", "awaiting", "approved", "rejected", "archived", "trash"] as const;

const opSchema = z.enum(["is", "not"]);

const conditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("status"), op: opSchema, values: z.array(z.enum(STATUS_VALUES)).min(1) }),
  z.object({ type: z.literal("participants"), op: opSchema, values: z.array(z.string().min(1)).min(1) }),
  z.object({ type: z.literal("author"), op: opSchema, values: z.array(z.string().min(1)).min(1) }),
  z.object({ type: z.literal("role"), values: z.array(z.enum(["author", "participant"])).min(1) }),
  z.object({
    type: z.literal("created"),
    preset: z.enum(["today", "yesterday", "7d", "30d", "before", "after", "on"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  z.object({
    type: z.literal("deadline"),
    preset: z.enum(["overdue", "today", "week", "before", "after"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  z.object({ type: z.literal("project"), op: opSchema, values: z.array(z.string().min(1)).min(1) }),
  z.object({ type: z.literal("favorite"), value: z.boolean() }),
]);

export const filtersSchema = z.object({
  version: z.literal(1),
  conditions: z.array(conditionSchema).max(30),
});

export type FilterCondition = z.infer<typeof conditionSchema>;
export type GroupFilters = z.infer<typeof filtersSchema>;

export function parseGroupFilters(raw: unknown): { ok: true; filters: GroupFilters } | { ok: false; legacyGroup?: string } {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return { ok: false };
    }
  }
  const parsed = filtersSchema.safeParse(value);
  if (parsed.success) {
    for (const condition of parsed.data.conditions) {
      if ((condition.type === "created" || condition.type === "deadline") && ["before", "after", "on"].includes(condition.preset) && !condition.date) {
        return { ok: false };
      }
    }
    return { ok: true, filters: parsed.data };
  }
  if (value && typeof value === "object" && "group" in value && typeof (value as { group?: unknown }).group === "string") {
    return { ok: false, legacyGroup: (value as { group: string }).group };
  }
  return { ok: false };
}

function zonedParts(date: Date, timezone: string) {
  const zoned = new TZDate(date.getTime(), timezone);
  return { y: zoned.getFullYear(), m: zoned.getMonth(), d: zoned.getDate(), day: zoned.getDay() };
}

function startOfZonedDay(y: number, m: number, d: number, timezone: string) {
  return new Date(new TZDate(y, m, d, 0, 0, 0, timezone).getTime());
}

function addDays(y: number, m: number, d: number, days: number) {
  const utc = new Date(Date.UTC(y, m, d + days));
  return { y: utc.getUTCFullYear(), m: utc.getUTCMonth(), d: utc.getUTCDate() };
}

function dayRange(date: string, timezone: string) {
  const [y, m, d] = date.split("-").map(Number);
  const start = startOfZonedDay(y, m - 1, d, timezone);
  const next = addDays(y, m - 1, d, 1);
  const end = startOfZonedDay(next.y, next.m, next.d, timezone);
  return { start, end };
}

function statusWhere(value: (typeof STATUS_VALUES)[number], now: Date): Prisma.AgreementWhereInput {
  if (value === "trash") return { deletedAt: { not: null } };
  if (value === "draft") {
    return { deletedAt: null, status: "draft", OR: [{ publishDate: null }, { publishDate: { lte: now } }] };
  }
  if (value === "scheduled") return { deletedAt: null, status: "draft", publishDate: { gt: now } };
  if (value === "awaiting") return { deletedAt: null, status: "awaiting" };
  if (value === "approved") return { deletedAt: null, status: "completed", isApproved: true };
  if (value === "rejected") {
    return {
      deletedAt: null,
      OR: [
        { status: "completed", isApproved: false },
        { status: "expired" },
      ],
    };
  }
  return { deletedAt: null, status: "archived" };
}

function conditionWhere(condition: FilterCondition, userId: string, timezone: string, now: Date): Prisma.AgreementWhereInput {
  if (condition.type === "status") {
    const any = { OR: condition.values.map((value) => statusWhere(value, now)) };
    return condition.op === "not" ? { NOT: any } : any;
  }
  if (condition.type === "participants") {
    const any = { sections: { some: { participants: { some: { userId: { in: condition.values } } } } } };
    return condition.op === "not" ? { NOT: any } : any;
  }
  if (condition.type === "author") {
    const any = { authorId: { in: condition.values } };
    return condition.op === "not" ? { authorId: { notIn: condition.values } } : any;
  }
  if (condition.type === "role") {
    const parts: Prisma.AgreementWhereInput[] = [];
    if (condition.values.includes("author")) parts.push({ authorId: userId });
    if (condition.values.includes("participant")) parts.push({ sections: { some: { participants: { some: { userId } } } } });
    return { OR: parts };
  }
  if (condition.type === "project") {
    if (condition.op === "not") return { OR: [{ projectId: null }, { projectId: { notIn: condition.values } }] };
    return { projectId: { in: condition.values } };
  }
  if (condition.type === "favorite") {
    return condition.value ? { favorites: { some: { userId } } } : { favorites: { none: { userId } } };
  }
  const today = zonedParts(now, timezone);
  const startToday = startOfZonedDay(today.y, today.m, today.d, timezone);
  const tomorrow = addDays(today.y, today.m, today.d, 1);
  const startTomorrow = startOfZonedDay(tomorrow.y, tomorrow.m, tomorrow.d, timezone);

  if (condition.type === "created") {
    if (condition.preset === "today") return { createdAt: { gte: startToday, lt: startTomorrow } };
    if (condition.preset === "yesterday") {
      const prev = addDays(today.y, today.m, today.d, -1);
      return { createdAt: { gte: startOfZonedDay(prev.y, prev.m, prev.d, timezone), lt: startToday } };
    }
    if (condition.preset === "7d" || condition.preset === "30d") {
      const back = addDays(today.y, today.m, today.d, condition.preset === "7d" ? -6 : -29);
      return { createdAt: { gte: startOfZonedDay(back.y, back.m, back.d, timezone), lt: startTomorrow } };
    }
    const range = dayRange(condition.date!, timezone);
    if (condition.preset === "before") return { createdAt: { lt: range.start } };
    if (condition.preset === "after") return { createdAt: { gte: range.end } };
    return { createdAt: { gte: range.start, lt: range.end } };
  }

  if (condition.preset === "overdue") return { deadline: { lt: now }, status: "awaiting", deletedAt: null };
  if (condition.preset === "today") return { deadline: { gte: startToday, lt: startTomorrow } };
  if (condition.preset === "week") {
    const weekday = today.day === 0 ? 6 : today.day - 1;
    const monday = addDays(today.y, today.m, today.d, -weekday);
    const nextMonday = addDays(monday.y, monday.m, monday.d, 7);
    return {
      deadline: {
        gte: startOfZonedDay(monday.y, monday.m, monday.d, timezone),
        lt: startOfZonedDay(nextMonday.y, nextMonday.m, nextMonday.d, timezone),
      },
    };
  }
  const range = dayRange(condition.date!, timezone);
  if (condition.preset === "before") return { deadline: { lt: range.start } };
  return { deadline: { gte: range.end } };
}

export function accessWhere(userId: string, includeTrash: boolean): Prisma.AgreementWhereInput {
  const visible: Prisma.AgreementWhereInput = {
    OR: [
      { authorId: userId },
      { sections: { some: { participants: { some: { userId } } } } },
    ],
  };
  if (!includeTrash) return { AND: [visible, { deletedAt: null }] };
  return {
    AND: [
      visible,
      { OR: [{ deletedAt: null }, { authorId: userId }] },
    ],
  };
}

export function filtersToWhere(
  raw: unknown,
  userId: string,
  timezone?: string | null,
  now = new Date(),
): Prisma.AgreementWhereInput {
  const parsed = parseGroupFilters(raw);
  if (!parsed.ok) return accessWhere(userId, false);
  const includeTrash = parsed.filters.conditions.some(
    (condition) => condition.type === "status" && condition.op === "is" && condition.values.includes("trash"),
  );
  const tz = normalizeTimezone(timezone);
  return {
    AND: [
      accessWhere(userId, includeTrash),
      ...parsed.filters.conditions.map((condition) => conditionWhere(condition, userId, tz, now)),
    ],
  };
}
