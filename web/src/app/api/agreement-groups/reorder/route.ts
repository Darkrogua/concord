import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { reorderAgreementGroups } from "@/lib/agreement-groups";

export async function PUT(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    return Response.json({ data: await reorderAgreementGroups(user.id, body.ids) });
  });
}
