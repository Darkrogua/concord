import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { assertAuthorCanEditStructure, resetSectionVotes, serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const section = await prisma.section.findUnique({ where: { id } });
    if (!section) throw new AppError("Раздел не найден", 404);
    const agreement = await assertAuthorCanEditStructure(section.agreementId, user.id);
    const body = await request.json();
    await prisma.section.update({
      where: { id },
      data: {
        name: body.name ?? section.name,
        showResultsBeforeVote:
          body.showResultsBeforeVote === undefined ? section.showResultsBeforeVote : Boolean(body.showResultsBeforeVote),
        participantsSeeEachOther:
          body.participantsSeeEachOther === undefined
            ? section.participantsSeeEachOther
            : Boolean(body.participantsSeeEachOther),
      },
    });
    if (agreement.status === "awaiting") await resetSectionVotes(id, user.id);
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const section = await prisma.section.findUnique({ where: { id }, include: { agreement: true } });
    if (!section) throw new AppError("Раздел не найден", 404);
    if (section.agreement.authorId !== user.id) throw new AppError("Недостаточно прав", 403);
    if (section.agreement.status !== "draft") throw new AppError("Удалять разделы можно только в черновике");
    await prisma.section.delete({ where: { id } });
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) });
  });
}
