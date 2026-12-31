import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const section = await prisma.section.findUnique({
      where: { id },
      include: { agreement: true, participants: true, blocks: true },
    });
    if (!section) throw new AppError("Раздел не найден", 404);
    if (section.agreement.authorId !== user.id) throw new AppError("Недостаточно прав", 403);
    if (section.agreement.status !== "draft") throw new AppError("Дублировать раздел можно в черновике");

    const max = await prisma.section.aggregate({
      where: { agreementId: section.agreementId },
      _max: { order: true },
    });
    const copy = await prisma.section.create({
      data: {
        agreementId: section.agreementId,
        name: `${section.name} (копия)`,
        order: (max._max.order ?? 0) + 1,
        showResultsBeforeVote: section.showResultsBeforeVote,
        participantsSeeEachOther: section.participantsSeeEachOther,
      },
    });
    for (const participant of section.participants) {
      await prisma.sectionParticipant.create({
        data: {
          sectionId: copy.id,
          userId: participant.userId,
          signatureId: participant.signatureId,
        },
      });
    }
    for (const block of section.blocks) {
      await prisma.informationBlock.create({
        data: {
          sectionId: copy.id,
          type: block.type,
          title: block.title,
          content: block.content ?? {},
          order: block.order,
        },
      });
    }
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) }, { status: 201 });
  });
}
