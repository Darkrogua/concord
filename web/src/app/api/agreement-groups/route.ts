import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const data = await prisma.agreementGroup.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });
    return Response.json({ data });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) throw new AppError("Укажите название группы");
    const data = await prisma.agreementGroup.create({
      data: { userId: user.id, name, filters: body.filters ?? {}, isDefault: false },
    });
    return Response.json({ data }, { status: 201 });
  });
}
