import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { uploadDir } from "@/lib/uploads";
import { randomUUID } from "crypto";

const ALLOWED = new Set(["jpeg", "png", "webp"]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const signature = await prisma.signature.findUnique({ where: { id } });
    if (!signature || signature.userId !== user.id) throw new AppError("Подпись не найдена", 404);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Выберите изображение");
    if (file.size > 15 * 1024 * 1024) throw new AppError("Файл не больше 15 МБ");

    const input = Buffer.from(await file.arrayBuffer());
    let meta: { format?: string };
    try {
      meta = await sharp(input).metadata();
    } catch {
      throw new AppError("Не удалось прочитать изображение");
    }
    if (!meta.format || !ALLOWED.has(meta.format)) {
      throw new AppError("Доступны только JPEG, PNG или WebP");
    }

    let output: Buffer;
    try {
      output = await sharp(input)
        .rotate()
        .resize(256, 256, { fit: "cover", position: "centre" })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new AppError("Не удалось обработать изображение");
    }

    const dir = uploadDir();
    await mkdir(dir, { recursive: true });
    const filename = `sig-${signature.id}-${randomUUID()}.webp`;
    await writeFile(path.join(dir, filename), output);

    await prisma.signature.update({ where: { id }, data: { photo: filename } });

    if (signature.photo && signature.photo !== filename) {
      await unlink(path.join(dir, signature.photo)).catch(() => {});
    }

    return Response.json({ photo: filename });
  });
}

export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const signature = await prisma.signature.findUnique({ where: { id } });
    if (!signature || signature.userId !== user.id) throw new AppError("Подпись не найдена", 404);

    await prisma.signature.update({ where: { id }, data: { photo: null } });
    if (signature.photo) {
      await unlink(path.join(uploadDir(), signature.photo)).catch(() => {});
    }

    return Response.json({ ok: true });
  });
}
