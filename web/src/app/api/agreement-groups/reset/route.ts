import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { resetAgreementGroups } from "@/lib/agreement-groups";

export async function POST() {
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ data: await resetAgreementGroups(user.id) });
  });
}
