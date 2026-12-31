import { prisma } from "@/lib/prisma";
import { createSession, publicUser, verifyPassword } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const user = await prisma.user.findUnique({
      where: { email },
      include: { signatures: true },
    });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppError("Неверный email или пароль", 401);
    }
    if (process.env.REQUIRE_EMAIL_VERIFICATION === "true" && !user.emailVerifiedAt) {
      throw new AppError("Подтвердите email, чтобы войти", 403);
    }
    await createSession(user.id);
    return Response.json({ user: publicUser(user) });
  });
}
