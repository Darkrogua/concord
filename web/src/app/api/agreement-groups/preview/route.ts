import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { filtersToWhere, parseGroupFilters } from "@/lib/agreement-filters";

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    const parsed = parseGroupFilters(body.filters ?? { version: 1, conditions: [] });
    if (!parsed.ok) throw new AppError("Некорректные условия фильтра");
    const count = await prisma.agreement.count({
      where: filtersToWhere(parsed.filters, user.id, user.timezone),
    });
    return Response.json({ data: { count } });
  });
}
