import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/api";
import { appUrl, sendMail } from "@/lib/mail";
import { buildPasswordResetEmail } from "@/lib/email/builders";

export async function POST(request: Request) {
  return handle(async () => {
    const { email } = await request.json();
    const user = await prisma.user.findUnique({ where: { email: String(email || "").toLowerCase() } });
    if (user) {
      const token = randomBytes(24).toString("hex");
      await prisma.authToken.create({
        data: {
          userId: user.id,
          type: "reset",
          token,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const link = appUrl(`/reset-password?token=${token}`);
      const resetEmail = buildPasswordResetEmail({ recipientName: user.name, resetUrl: link });
      await sendMail(user.email, resetEmail.subject, resetEmail.text, resetEmail.html);
    }
    return Response.json({ ok: true });
  });
}
