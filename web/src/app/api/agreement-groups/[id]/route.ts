import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { deleteAgreementGroup, updateAgreementGroup } from "@/lib/agreement-groups";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const data = await updateAgreementGroup(user.id, id, await request.json());
    return Response.json({ data });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    await deleteAgreementGroup(user.id, id);
    return Response.json({ ok: true });
  });
}
