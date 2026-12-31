import { recordAgreementRevision } from "@/lib/revisions";
import { readFile, unlink } from "fs/promises";
import path from "path";
import { getCurrentUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { assertAuthorCanEditStructure } from "@/lib/agreements";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await context.params;
    const file = await prisma.storedFile.findUnique({
      where: { id },
      include: { block: { include: { section: { include: { agreement: true, participants: true } } } } },
    });
    if (!file) throw new AppError("Файл не найден", 404);
    const user = await getCurrentUser();
    const agreement = file.block.section.agreement;
    const allowed =
      Boolean(agreement.publicToken) ||
      user?.id === agreement.authorId ||
      file.block.section.participants.some((item) => item.userId === user?.id);
    if (!allowed) throw new AppError("Недостаточно прав", 403);

    const fullPath = path.join(process.env.UPLOAD_DIR || "./uploads", file.path);
    const buffer = await readFile(fullPath);
    return new Response(buffer, {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `${file.mimeType.startsWith("image/") ? "inline" : "attachment"}; filename="${encodeURIComponent(file.name)}"`,
      },
    });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await getCurrentUser();
    if (!user) throw new AppError("Нужно войти в аккаунт", 401);
    const { id } = await context.params;
    const file = await prisma.storedFile.findUnique({
      where: { id },
      include: { block: { include: { section: true } } },
    });
    if (!file) throw new AppError("Файл не найден", 404);
    await assertAuthorCanEditStructure(file.block.section.agreementId, user.id);
    await prisma.storedFile.delete({ where: { id } });
    try {
      await unlink(path.join(process.env.UPLOAD_DIR || "./uploads", file.path));
    } catch {
      // file may already be gone
    }
    await recordAgreementRevision(file.block.section.agreementId, user.id);
    return Response.json({ ok: true });
  });
}
