import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function POST(request: Request) {
  return handle(async () => {
    const { token } = await request.json();
    const record = await prisma.authToken.findUnique({ where: { token: String(token || "") } });
    if (!record || record.type !== "verify" || record.expiresAt < new Date()) {
      throw new AppError("Ссылка подтверждения недействительна");
    }
    await prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    });
    await prisma.authToken.deleteMany({ where: { userId: record.userId, type: "verify" } });
    await createSession(record.userId);
    return Response.json({ ok: true });
  });
}
