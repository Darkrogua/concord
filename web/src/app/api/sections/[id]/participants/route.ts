import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { assertAuthorCanEditStructure, resetSectionVotes, serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const section = await prisma.section.findUnique({ where: { id } });
    if (!section) throw new AppError("Раздел не найден", 404);
    const agreement = await assertAuthorCanEditStructure(section.agreementId, user.id);
    const body = await request.json();
    const participants = Array.isArray(body.participants) ? body.participants : [];
    for (const item of participants) {
      if (!item.userId || !item.signatureId) continue;
      await prisma.sectionParticipant.upsert({
        where: {
          sectionId_userId_signatureId: {
            sectionId: id,
            userId: item.userId,
            signatureId: item.signatureId,
          },
        },
        update: {},
        create: { sectionId: id, userId: item.userId, signatureId: item.signatureId },
      });
    }
    if (agreement.status === "awaiting") await resetSectionVotes(id, user.id);
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) });
  });
}
