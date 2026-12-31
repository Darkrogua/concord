import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { activePhoto } from "@/lib/signature-avatar";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const rows = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const agreementIds = [
      ...new Set(
        rows
          .map((row) => {
            const d = row.data as { agreementId?: string } | null;
            return typeof d?.agreementId === "string" ? d.agreementId : null;
          })
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const agreements = agreementIds.length
      ? await prisma.agreement.findMany({
          where: { id: { in: agreementIds } },
          select: {
            id: true,
            author: { select: { name: true, signatures: true } },
          },
        })
      : [];
    const authorMap = new Map(
      agreements.map((a) => [a.id, { name: a.author.name, photo: activePhoto(a.author.signatures) }]),
    );

    const data = rows.map((row) => {
      const d = row.data as { agreementId?: string } | null;
      const author = d?.agreementId ? authorMap.get(d.agreementId) : undefined;
      return {
        ...row,
        actor: author ? { name: author.name, photo: author.photo } : null,
        userPhoto: activePhoto(user.signatures),
      };
    });
    const unread = data.filter((item) => !item.readAt).length;
    return Response.json({ data, unread });
  });
}
