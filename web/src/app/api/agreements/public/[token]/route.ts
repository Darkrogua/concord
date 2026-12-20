import { handle } from "@/lib/api";
import { serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_: Request, context: { params: Promise<{ token: string }> }) {
  return handle(async () => {
    const { token } = await context.params;
    const agreement = await prisma.agreement.findUnique({ where: { publicToken: token } });
    if (!agreement || agreement.deletedAt) throw new AppError("Согласование не найдено", 404);
    const user = await getCurrentUser();
    const isAuthor = user?.id === agreement.authorId;
    const isParticipant = user
      ? Boolean(
          await prisma.sectionParticipant.findFirst({
            where: { userId: user.id, section: { agreementId: agreement.id } },
          }),
        )
      : false;
    const publicView = !isAuthor && !isParticipant;
    return Response.json({
      data: await serializeAgreement(agreement.id, user?.id ?? null, { publicView }),
    });
  });
}
