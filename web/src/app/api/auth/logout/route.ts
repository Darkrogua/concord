import { clearSession } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function POST() {
  return handle(async () => {
    await clearSession();
    return Response.json({ ok: true });
  });
}
