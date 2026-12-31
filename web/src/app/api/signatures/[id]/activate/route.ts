import { prisma } from "@/lib/prisma";
import { publicUser, requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const signature = await prisma.signature.findUnique({ where: { id } });
    if (!signature || signature.userId !== user.id) throw new AppError("Подпись не найдена", 404);
    await prisma.signature.updateMany({ where: { userId: user.id }, data: { isActive: false } });
    await prisma.signature.update({ where: { id }, data: { isActive: true } });
    const fresh = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { signatures: true },
    });
    return Response.json({ user: publicUser(fresh) });
  });
}
