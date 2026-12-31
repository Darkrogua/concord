import { prisma } from "@/lib/prisma";
import { clearSession, publicUser, requireUser, verifyPassword } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { isValidTimezone } from "@/lib/timezone";

export async function PUT(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    if (body.timezone !== undefined && !isValidTimezone(body.timezone)) {
      throw new AppError("Укажите корректный часовой пояс", 400);
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: body.name ? String(body.name) : user.name,
        theme: body.theme === "dark" || body.theme === "light" ? body.theme : user.theme,
        timezone: body.timezone ?? user.timezone,
      },
      include: { signatures: true },
    });
    return Response.json({ user: publicUser(updated) });
  });
}

export async function DELETE(request: Request) {
  return handle(async () => {
    const user = await requireUser();
    const body = await request.json();
    if (!(await verifyPassword(String(body.password || ""), user.passwordHash))) {
      throw new AppError("Неверный пароль");
    }
    await prisma.user.delete({ where: { id: user.id } });
    await clearSession();
    return Response.json({ ok: true });
  });
}
