import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { listAgreementRevisions } from "@/lib/revisions";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    return Response.json({ data: await listAgreementRevisions(id, user.id) });
  });
}
