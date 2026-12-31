import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { restoreAgreementRevision } from "@/lib/revisions";

export async function POST(request: Request, context: { params: Promise<{ id: string; revisionId: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id, revisionId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const data = await restoreAgreementRevision(id, revisionId, user.id, Boolean(body.confirmVoteReset));
    return Response.json({ data });
  });
}
