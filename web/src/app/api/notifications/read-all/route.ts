import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function PUT() {
  return handle(async () => {
    const user = await requireUser();
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return Response.json({ ok: true });
  });
}
