import { prisma } from "./prisma";
import { AppError } from "./errors";

export const SYSTEM_TABS = [
  { slug: "incoming", name: "Согласования" },
  { slug: "favorites", name: "Избранное" },
  { slug: "archive", name: "Архив" },
  { slug: "outgoing", name: "Исходящие" },
  { slug: "running", name: "Запущенные" },
  { slug: "completed", name: "Завершенные" },
  { slug: "trash", name: "Корзина" },
  { slug: "all", name: "Все" },
] as const;

const SYSTEM_SLUGS = new Set<string>(SYSTEM_TABS.map((tab) => tab.slug));

export function isSystemGroup(group: { isDefault: boolean; slug: string | null }) {
  return group.isDefault || Boolean(group.slug && SYSTEM_SLUGS.has(group.slug));
}

export async function ensureSystemGroups(userId: string) {
  const existing = await prisma.agreementGroup.findMany({ where: { userId } });
  const bySlug = new Map(existing.filter((group) => group.slug).map((group) => [group.slug as string, group]));
  for (const tab of SYSTEM_TABS) {
    const found = bySlug.get(tab.slug);
    if (!found) {
      await prisma.agreementGroup.create({
        data: {
          userId,
          name: tab.name,
          slug: tab.slug,
          isDefault: true,
          filters: { group: tab.slug },
        },
      });
    } else if (!found.isDefault) {
      await prisma.agreementGroup.update({ where: { id: found.id }, data: { isDefault: true } });
    }
  }
  const incoming = bySlug.get("incoming");
  if (incoming && incoming.name === "Входящие") {
    await prisma.agreementGroup.update({ where: { id: incoming.id }, data: { name: "Согласования" } });
  }

  const groups = await prisma.agreementGroup.findMany({ where: { userId } });
  if (groups.length > 1 && groups.every((group) => group.order === 0)) {
    const rank = new Map<string, number>(SYSTEM_TABS.map((tab, index) => [tab.slug, index]));
    const sorted = [...groups].sort((a, b) => {
      const ai = a.slug && rank.has(a.slug) ? rank.get(a.slug)! : 100;
      const bi = b.slug && rank.has(b.slug) ? rank.get(b.slug)! : 100;
      if (ai !== bi) return ai - bi;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
    await prisma.$transaction(
      sorted.map((group, index) => prisma.agreementGroup.update({ where: { id: group.id }, data: { order: index } })),
    );
  }
}

export async function listAgreementGroups(userId: string) {
  await ensureSystemGroups(userId);
  return prisma.agreementGroup.findMany({
    where: { userId },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

export async function updateAgreementGroup(
  userId: string,
  id: string,
  data: { name?: unknown; isHidden?: unknown; order?: unknown; filters?: unknown },
) {
  const group = await prisma.agreementGroup.findUnique({ where: { id } });
  if (!group || group.userId !== userId) throw new AppError("Группа не найдена", 404);
  const patch: { name?: string; isHidden?: boolean; order?: number; filters?: object } = {};
  if (data.filters !== undefined) {
    const { parseGroupFilters } = await import("./agreement-filters");
    const parsed = parseGroupFilters(data.filters);
    if (!parsed.ok) throw new AppError("Некорректные условия фильтра");
    patch.filters = parsed.filters;
  }
  if (data.name !== undefined) {
    const name = String(data.name).trim();
    if (!name) throw new AppError("Укажите название группы");
    if (name.length > 80) throw new AppError("Название слишком длинное");
    patch.name = name;
  }
  if (data.isHidden !== undefined) patch.isHidden = Boolean(data.isHidden);
  if (data.order !== undefined) {
    const order = Number(data.order);
    if (!Number.isInteger(order) || order < 0) throw new AppError("Некорректный порядок");
    patch.order = order;
  }
  return prisma.agreementGroup.update({ where: { id }, data: patch });
}

export async function deleteAgreementGroup(userId: string, id: string) {
  const group = await prisma.agreementGroup.findUnique({ where: { id } });
  if (!group || group.userId !== userId) throw new AppError("Группа не найдена", 404);
  if (isSystemGroup(group)) throw new AppError("Системную вкладку нельзя удалить");
  await prisma.agreementGroup.delete({ where: { id } });
}

export async function reorderAgreementGroups(userId: string, ids: unknown) {
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) throw new AppError("Некорректный порядок");
  const groups = await prisma.agreementGroup.findMany({ where: { userId }, select: { id: true } });
  const owned = new Set(groups.map((group) => group.id));
  const unique = new Set(ids as string[]);
  if (unique.size !== ids.length || ids.length !== groups.length || (ids as string[]).some((id) => !owned.has(id))) {
    throw new AppError("Порядок должен включать все свои группы");
  }
  await prisma.$transaction(
    (ids as string[]).map((id, index) => prisma.agreementGroup.update({ where: { id }, data: { order: index } })),
  );
  return listAgreementGroups(userId);
}

export async function resetAgreementGroups(userId: string) {
  await ensureSystemGroups(userId);
  const groups = await prisma.agreementGroup.findMany({ where: { userId }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
  const system = SYSTEM_TABS.map((tab) => groups.find((group) => group.slug === tab.slug)).filter(Boolean);
  const custom = groups.filter((group) => !isSystemGroup(group));
  const ordered = [...system, ...custom] as typeof groups;
  await prisma.$transaction(
    ordered.map((group, index) => {
      const tab = SYSTEM_TABS.find((item) => item.slug === group.slug);
      return prisma.agreementGroup.update({
        where: { id: group.id },
        data: {
          order: index,
          isHidden: false,
          ...(tab && isSystemGroup(group) ? { name: tab.name } : {}),
        },
      });
    }),
  );
  return listAgreementGroups(userId);
}
