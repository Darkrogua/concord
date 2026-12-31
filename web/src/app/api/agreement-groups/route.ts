import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { listAgreementGroups } from "@/lib/agreement-groups";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ data: await listAgreementGroups(user.id) });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) throw new AppError("Укажите название группы");
    await listAgreementGroups(user.id);
    const max = await prisma.agreementGroup.aggregate({ where: { userId: user.id }, _max: { order: true } });
    const data = await prisma.agreementGroup.create({
      data: {
        userId: user.id,
        name,
        filters: body.filters ?? {},
        isDefault: false,
        order: (max._max.order ?? -1) + 1,
      },
    });
    return Response.json({ data }, { status: 201 });
  });
}
