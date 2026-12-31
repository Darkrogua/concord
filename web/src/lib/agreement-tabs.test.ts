import { describe, expect, it } from "vitest";
import { isAgreementTabActive, resolveSelectedTabId, selectedTabSlug } from "./agreement-tabs";

const all = { id: "sys-all", slug: "all", label: "Все" };
const testGroup = { id: "cmyc47m87000lko4q3he993ue", slug: null, label: "Тестовый" };
const taala = { id: "cmyc5gixh0001qi4ol65ttytn", slug: null, label: "Таала" };
const tabs = [all, testGroup, taala];

describe("активная вкладка согласований", () => {
  it("подсвечивает только выбранную группу по id, даже если у кастомных групп фильтр Все", () => {
    const selected = resolveSelectedTabId("all", tabs);
    expect(selected).toBe("sys-all");
    expect(tabs.filter((tab) => isAgreementTabActive(selected, tab)).map((tab) => tab.label)).toEqual(["Все"]);
  });

  it("подсвечивает только выбранную кастомную группу", () => {
    expect(tabs.filter((tab) => isAgreementTabActive(testGroup.id, tab)).map((tab) => tab.id)).toEqual([testGroup.id]);
    expect(isAgreementTabActive(testGroup.id, all)).toBe(false);
    expect(isAgreementTabActive(testGroup.id, taala)).toBe(false);
  });

  it("не считает совпадение фильтра активностью", () => {
    const legacyKey = "all";
    expect(isAgreementTabActive(legacyKey, testGroup)).toBe(false);
    expect(selectedTabSlug(testGroup.id, tabs)).toBeNull();
    expect(selectedTabSlug("all", tabs)).toBe("all");
  });
});
