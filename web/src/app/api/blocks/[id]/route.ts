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
    const block = await prisma.informationBlock.findUnique({
      where: { id },
      include: { section: true },
    });
    if (!block) throw new AppError("Блок не найден", 404);
    const agreement = await assertAuthorCanEditStructure(block.section.agreementId, user.id);
    const body = await request.json();
    await prisma.informationBlock.update({
      where: { id },
      data: {
        title: body.title === undefined ? block.title : body.title,
        content: body.content === undefined ? block.content : body.content,
      },
    });
    if (agreement.status === "awaiting") await resetSectionVotes(block.sectionId, user.id);
    await recordAgreementRevision(block.section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(block.section.agreementId, user.id) });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const block = await prisma.informationBlock.findUnique({
      where: { id },
      include: { section: true },
    });
    if (!block) throw new AppError("Блок не найден", 404);
    const agreement = await assertAuthorCanEditStructure(block.section.agreementId, user.id);
    await prisma.informationBlock.delete({ where: { id } });
    if (agreement.status === "awaiting") await resetSectionVotes(block.sectionId, user.id);
    await recordAgreementRevision(block.section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(block.section.agreementId, user.id) });
  });
}
