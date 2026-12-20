import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/api";
import { AppError } from "@/lib/errors";

export async function GET() {
  return handle(async () => {
    if (process.env.MAIL_PREVIEW !== "true") throw new AppError("Недоступно", 404);
    const data = await prisma.mailMessage.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return Response.json({ data });
  });
}
