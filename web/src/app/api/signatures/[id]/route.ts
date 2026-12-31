import { unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { uploadDir } from "@/lib/uploads";

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const signatures = await prisma.signature.findMany({ where: { userId: user.id } });
    const signature = signatures.find((item) => item.id === id);
    if (!signature) throw new AppError("Подпись не найдена", 404);
    if (signatures.length < 2) throw new AppError("Нельзя удалить последнюю подпись");
    await prisma.signature.delete({ where: { id } });
    if (signature.photo) {
      await unlink(path.join(uploadDir(), signature.photo)).catch(() => {});
    }
    if (signature.isActive) {
      const next = signatures.find((item) => item.id !== id);
      if (next) await prisma.signature.update({ where: { id: next.id }, data: { isActive: true } });
    }
    return Response.json({ ok: true });
  });
}
