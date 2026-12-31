import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { getAgreementRevision } from "@/lib/revisions";

export async function GET(_: Request, context: { params: Promise<{ id: string; revisionId: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id, revisionId } = await context.params;
    return Response.json({ data: await getAgreementRevision(id, revisionId, user.id) });
  });
}
