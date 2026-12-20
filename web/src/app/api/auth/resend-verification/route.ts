import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/api";
import { appUrl, sendMail } from "@/lib/mail";
import { buildResendVerifyEmail } from "@/lib/email/builders";

export async function POST(request: Request) {
  return handle(async () => {
    const { email } = await request.json();
    const user = await prisma.user.findUnique({ where: { email: String(email || "").toLowerCase() } });
    if (user && !user.emailVerifiedAt) {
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
      const verificationEmail = buildResendVerifyEmail({
        recipientName: user.name,
        verifyUrl: link,
      });
      await sendMail(user.email, verificationEmail.subject, verificationEmail.text, verificationEmail.html);
    }
    return Response.json({ ok: true });
  });
}
