import { prisma } from "./prisma";

const DEFAULT_GROUPS = [
  { name: "Входящие", slug: "incoming" },
  { name: "Исходящие", slug: "outgoing" },
  { name: "Запущенные", slug: "running" },
  { name: "Все", slug: "all" },
  { name: "Избранное", slug: "favorites" },
  { name: "Корзина", slug: "trash" },
  { name: "Завершенные", slug: "completed" },
];

export async function setupNewUser(userId: string, name: string) {
  await prisma.signature.create({
    data: { userId, name: name || "Основная", isActive: true },
  });

  await prisma.agreementGroup.createMany({
    data: DEFAULT_GROUPS.map((group) => ({
      userId,
      name: group.name,
      slug: group.slug,
      isDefault: true,
      filters: { group: group.slug },
    })),
  });
}
