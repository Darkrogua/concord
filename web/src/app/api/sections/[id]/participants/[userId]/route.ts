import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { assertAuthorCanEditStructure, resetSectionVotes, serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function DELETE(_: Request, context: { params: Promise<{ id: string; userId: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id, userId } = await context.params;
    const section = await prisma.section.findUnique({ where: { id } });
    if (!section) throw new AppError("Раздел не найден", 404);
    const agreement = await assertAuthorCanEditStructure(section.agreementId, user.id);
    await prisma.sectionParticipant.deleteMany({ where: { sectionId: id, userId } });
    if (agreement.status === "awaiting") await resetSectionVotes(id, user.id);
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) });
  });
}
