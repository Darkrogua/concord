import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";

export async function GET(request: Request) {
  return handle(async () => {
    await requireUser();
    const q = new URL(request.url).searchParams.get("q")?.trim() || "";
    const users = await prisma.user.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q } },
              { email: { contains: q } },
            ],
          }
        : undefined,
      take: 30,
      orderBy: { name: "asc" },
      include: { signatures: true },
    });
    return Response.json({
      data: users.map((user) => {
        const sig = user.signatures.find((item) => item.isActive) ?? user.signatures[0];
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          photo: sig?.photo ?? null,
          signatureId: sig?.id,
        };
      }),
    });
  });
}
