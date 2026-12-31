import { describe, expect, it } from "vitest";
import { filtersToWhere, parseGroupFilters } from "./agreement-filters";

const userId = "user-1";
const now = new Date("2026-06-15T12:00:00.000Z");

describe("условия групп фильтров", () => {
  it("объединяет значения через ИЛИ, а условия через И", () => {
    const where = filtersToWhere({
      version: 1,
      conditions: [
        { type: "status", op: "is", values: ["draft", "awaiting"] },
        { type: "author", op: "is", values: ["a", "b"] },
      ],
    }, userId, "Europe/Saratov", now);
    const and = (where as { AND: unknown[] }).AND;
    expect(and).toHaveLength(3);
    expect(JSON.stringify(and[1])).toContain("draft");
    expect(JSON.stringify(and[1])).toContain("awaiting");
    expect(JSON.stringify(and[2])).toContain("a");
  });

  it("строит отрицание", () => {
    const where = filtersToWhere({
      version: 1,
      conditions: [{ type: "status", op: "not", values: ["archived"] }],
    }, userId, "Europe/Saratov", now);
    expect(JSON.stringify(where)).toContain("NOT");
  });

  it("считает сегодня в часовом поясе пользователя", () => {
    const where = filtersToWhere({
      version: 1,
      conditions: [{ type: "created", preset: "today" }],
    }, userId, "Europe/Saratov", now);
    const text = JSON.stringify(where);
    expect(text).toContain("2026-06-14T20:00:00.000Z");
    expect(text).toContain("2026-06-15T20:00:00.000Z");
  });

  it("отклоняет неверный JSON", () => {
    expect(parseGroupFilters("{").ok).toBe(false);
    expect(parseGroupFilters({ version: 2, conditions: [] }).ok).toBe(false);
    expect(parseGroupFilters({ version: 1, conditions: [{ type: "status", op: "is", values: [] }] }).ok).toBe(false);
    const where = filtersToWhere("{", userId, "Europe/Saratov", now);
    expect(JSON.stringify(where)).toContain(userId);
  });
});
