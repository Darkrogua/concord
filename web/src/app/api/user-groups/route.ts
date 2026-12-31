import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { signaturePhotoMap } from "@/lib/signature-avatar";

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    const groups = await prisma.userGroup.findMany({
      where: { userId: user.id },
      include: { members: { include: { user: true } } },
      orderBy: { name: "asc" },
    });
    const photos = await signaturePhotoMap(groups.flatMap((group) => group.members.map((m) => m.userId)));
    return Response.json({
      data: groups.map((group) => ({
        id: group.id,
        name: group.name,
        users: group.members.map((member) => ({
          id: member.user.id,
          name: member.user.name,
          email: member.user.email,
          photo: photos.get(member.userId) ?? null,
        })),
      })),
    });
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    const name = String(body.name || "").trim();
    if (!name) throw new AppError("Укажите название группы");
    const group = await prisma.userGroup.create({ data: { userId: user.id, name } });
    const userIds: string[] = Array.isArray(body.userIds) ? body.userIds : [];
    for (const userId of userIds) {
      await prisma.userGroupMember.create({ data: { userGroupId: group.id, userId } });
    }
    return Response.json({ data: group }, { status: 201 });
  });
}
