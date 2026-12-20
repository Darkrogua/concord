import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const group = await prisma.userGroup.findUnique({ where: { id } });
    if (!group || group.userId !== user.id) throw new AppError("Группа не найдена", 404);
    const body = await request.json();
    if (body.name) await prisma.userGroup.update({ where: { id }, data: { name: String(body.name) } });
    if (Array.isArray(body.userIds)) {
      await prisma.userGroupMember.deleteMany({ where: { userGroupId: id } });
      for (const userId of body.userIds) {
        await prisma.userGroupMember.create({ data: { userGroupId: id, userId } });
      }
    }
    return Response.json({ ok: true });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const group = await prisma.userGroup.findUnique({ where: { id } });
    if (!group || group.userId !== user.id) throw new AppError("Группа не найдена", 404);
    await prisma.userGroup.delete({ where: { id } });
    return Response.json({ ok: true });
  });
}
