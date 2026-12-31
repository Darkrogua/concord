import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const data = await prisma.project.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } });
    return Response.json({ data });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) throw new AppError("Укажите название проекта");
    const data = await prisma.project.create({ data: { userId: user.id, name } });
    return Response.json({ data }, { status: 201 });
  });
}
