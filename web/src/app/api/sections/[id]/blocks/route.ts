import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { assertAuthorCanEditStructure, resetSectionVotes, serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

const TYPES = ["text", "gallery", "files", "links", "code"];

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const section = await prisma.section.findUnique({ where: { id } });
    if (!section) throw new AppError("Раздел не найден", 404);
    const agreement = await assertAuthorCanEditStructure(section.agreementId, user.id);
    const body = await request.json();
    if (!TYPES.includes(body.type)) throw new AppError("Неизвестный тип блока");
    const max = await prisma.informationBlock.aggregate({ where: { sectionId: id }, _max: { order: true } });
    await prisma.informationBlock.create({
      data: {
        sectionId: id,
        type: body.type,
        title: body.title ?? null,
        content: body.content ?? defaultContent(body.type),
        order: (max._max.order ?? 0) + 1,
      },
    });
    if (agreement.status === "awaiting") await resetSectionVotes(id, user.id);
    await recordAgreementRevision(section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(section.agreementId, user.id) }, { status: 201 });
  });
}

function defaultContent(type: string) {
  if (type === "links") return { links: [] };
  if (type === "gallery") return { items: [] };
  if (type === "files") return {};
  return { body: "" };
}
