import { prisma } from "@/lib/prisma";
import { publicUser, requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ data: user.signatures });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) throw new AppError("Укажите название подписи");
    await prisma.signature.create({ data: { userId: user.id, name, isActive: false } });
    const fresh = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { signatures: true },
    });
    return Response.json({ user: publicUser(fresh) }, { status: 201 });
  });
}
