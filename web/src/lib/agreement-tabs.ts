export type AgreementTab = {
  id: string;
  slug: string | null;
  label: string;
};

const SYSTEM_SLUGS = new Set(["incoming", "favorites", "archive", "outgoing", "running", "completed", "trash", "all"]);

export function isAgreementTabActive(selected: string, tab: { id: string; slug: string | null }): boolean {
  if (selected === tab.id) return true;
  return Boolean(tab.slug) && selected === tab.slug;
}

export function resolveSelectedTabId(selected: string, tabs: { id: string; slug: string | null }[]): string {
  if (tabs.some((tab) => tab.id === selected)) return selected;
  const bySlug = tabs.find((tab) => tab.slug === selected);
  return bySlug ? bySlug.id : selected;
}

export function selectedTabSlug(selected: string, tabs: { id: string; slug: string | null }[]): string | null {
  const tab = tabs.find((item) => item.id === selected) || tabs.find((item) => item.slug === selected);
  if (tab) return tab.slug;
  return SYSTEM_SLUGS.has(selected) ? selected : null;
}

export function tabSeenKey(tab: { id: string; slug: string | null }): string {
  return tab.slug || tab.id;
}
