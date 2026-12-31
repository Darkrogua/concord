import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { assertAuthorCanEditStructure, serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    await assertAuthorCanEditStructure(id, user.id);
    const body = await request.json();
    const max = await prisma.section.aggregate({ where: { agreementId: id }, _max: { order: true } });
    await prisma.section.create({
      data: {
        agreementId: id,
        name: String(body.name || "Новый раздел"),
        order: (max._max.order ?? 0) + 1,
        showResultsBeforeVote: Boolean(body.showResultsBeforeVote),
        participantsSeeEachOther: body.participantsSeeEachOther !== false,
      },
    });
    await recordAgreementRevision(id, user.id);
    return Response.json({ data: await serializeAgreement(id, user.id) }, { status: 201 });
  });
}
