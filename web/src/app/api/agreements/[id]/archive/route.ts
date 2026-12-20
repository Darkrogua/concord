import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { archiveAgreement } from "@/lib/agreements";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    return Response.json({ data: await archiveAgreement(id, user.id) });
  });
}
