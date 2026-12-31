import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await request.json();
    const token = String(body.token || "");
    const password = String(body.password || "");
    const confirmation = String(body.passwordConfirmation || "");
    if (password.length < 8 || password !== confirmation) {
      throw new AppError("Пароль должен быть не короче 8 символов и совпадать с повтором");
    }
    const record = await prisma.authToken.findUnique({ where: { token } });
    if (!record || record.type !== "reset" || record.expiresAt < new Date()) {
      throw new AppError("Ссылка сброса недействительна");
    }
    await prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: await hashPassword(password) },
    });
    await prisma.authToken.deleteMany({ where: { userId: record.userId, type: "reset" } });
    return Response.json({ ok: true });
  });
}
