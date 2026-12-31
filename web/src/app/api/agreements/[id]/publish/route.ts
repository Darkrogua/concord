import { recordAgreementRevision } from "@/lib/revisions";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { publishAgreement } from "@/lib/agreements";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const data = await publishAgreement(id, user.id);
    await recordAgreementRevision(id, user.id, "Запуск согласования");
    return Response.json({ data });
  });
}
