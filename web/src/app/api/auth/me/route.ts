import { getCurrentUser, publicUser } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET() {
  return handle(async () => {
    const user = await getCurrentUser();
    return Response.json({ user: user ? publicUser(user) : null });
  });
}
