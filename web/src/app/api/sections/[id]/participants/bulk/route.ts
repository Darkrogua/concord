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
    const group = await prisma.userGroup.findUnique({
      where: { id: String(body.userGroupId || "") },
      include: { members: { include: { user: { include: { signatures: true } } } } },
    });
    if (!group || group.userId !== user.id) throw new AppError("Группа не найдена", 404);
    for (const member of group.members) {
      const signatureId =
        member.user.signatures.find((item) => item.isActive)?.id ?? member.user.signatures[0]?.id;
      if (!signatureId) continue;
      await prisma.sectionParticipant.upsert({
        where: {
          sectionId_userId_signatureId: {
            sectionId: id,
            userId: member.userId,
            signatureId,
          },
        },
        update: {},
        create: { sectionId: id, userId: member.userId, signatureId },
      });
    }
    if (agreement.status === "awaiting") await resetSectionVotes(id, user.id);
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) });
  });
}
