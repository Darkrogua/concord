import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword, publicUser } from "@/lib/auth";
import { setupNewUser } from "@/lib/onboarding";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { appUrl, sendMail } from "@/lib/mail";
import { buildVerifyEmail } from "@/lib/email/builders";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await request.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const confirmation = String(body.passwordConfirmation || body.password_confirmation || "");

    if (!name || !email || password.length < 8) {
      throw new AppError("Заполните имя, email и пароль не короче 8 символов");
    }
    if (password !== confirmation) throw new AppError("Пароли не совпадают");

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new AppError("Пользователь с таким email уже есть");

    const user = await prisma.user.create({
      data: { name, email, passwordHash: await hashPassword(password) },
    });
    await setupNewUser(user.id, name);

    const token = randomBytes(24).toString("hex");
    await prisma.authToken.create({
      data: {
        userId: user.id,
        type: "verify",
        token,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const link = appUrl(`/verify-email?token=${token}`);
    const verificationEmail = buildVerifyEmail({ recipientName: name, verifyUrl: link });
    await sendMail(email, verificationEmail.subject, verificationEmail.text, verificationEmail.html);

    if (process.env.REQUIRE_EMAIL_VERIFICATION !== "true") {
      await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
      await createSession(user.id);
    }

    const fresh = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { signatures: true },
    });
    return Response.json({
      user: publicUser(fresh),
      needsVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    });
  });
}
