import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { listAgreementGroups } from "@/lib/agreement-groups";
import { filtersToWhere, parseGroupFilters } from "@/lib/agreement-filters";
import type { Prisma } from "@prisma/client";

function legacyWhere(slug: string, userId: string): Prisma.AgreementWhereInput {
  if (slug === "outgoing") return { authorId: userId, deletedAt: null };
  if (slug === "favorites") return { favorites: { some: { userId } }, deletedAt: null };
  if (slug === "trash") return { authorId: userId, deletedAt: { not: null } };
  if (slug === "archive") {
    return { status: "archived", deletedAt: null, OR: [{ authorId: userId }, { sections: { some: { participants: { some: { userId } } } } }] };
  }
  if (slug === "completed") {
    return { status: { in: ["completed", "expired"] }, deletedAt: null, OR: [{ authorId: userId }, { sections: { some: { participants: { some: { userId } } } } }] };
  }
  if (slug === "running") {
    return { status: "awaiting", deletedAt: null, OR: [{ authorId: userId }, { sections: { some: { participants: { some: { userId } } } } }] };
  }
  if (slug === "all") {
    return { deletedAt: null, OR: [{ authorId: userId }, { sections: { some: { participants: { some: { userId } } } } }] };
  }
  return {
    status: "awaiting",
    deletedAt: null,
    sections: { some: { participants: { some: { userId } }, votes: { none: { userId } } } },
  };
}

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const groups = await listAgreementGroups(user.id);
    const data: Record<string, { count: number; latest: string | null }> = {};
    for (const group of groups) {
      const parsed = parseGroupFilters(group.filters);
      const where = parsed.ok || !group.slug
        ? filtersToWhere(parsed.ok ? group.filters : { version: 1, conditions: [] }, user.id, user.timezone)
        : legacyWhere(group.slug, user.id);
      const [count, latest] = await Promise.all([
        prisma.agreement.count({ where }),
        prisma.agreement.findFirst({ where, orderBy: { updatedAt: "desc" }, select: { updatedAt: true, createdAt: true, publishDate: true } }),
      ]);
      data[group.id] = {
        count,
        latest: latest ? (latest.updatedAt || latest.createdAt).toISOString() : null,
      };
    }
    return Response.json({ data });
  });
}
