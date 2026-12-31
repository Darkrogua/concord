import { recordAgreementRevision } from "@/lib/revisions";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { serializeAgreement, softDeleteAgreement, updateAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await context.params;
    const user = await getCurrentUser();
    const agreement = await prisma.agreement.findUnique({ where: { id } });
    if (!agreement) throw new AppError("Согласование не найдено", 404);
    if (agreement.deletedAt && agreement.authorId !== user?.id) {
      throw new AppError("Согласование не найдено", 404);
    }
    return Response.json({ data: await serializeAgreement(id, user?.id ?? null) });
  });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const data = await updateAgreement(id, user.id, await request.json());
    await recordAgreementRevision(id, user.id);
    return Response.json({ data });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    await softDeleteAgreement(id, user.id);
    return Response.json({ ok: true });
  });
}
