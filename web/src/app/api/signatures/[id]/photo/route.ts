import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { handle } from "@/lib/api";
import { uploadDir } from "@/lib/uploads";
import { randomUUID } from "crypto";

// The production CPU cannot run sharp, so the browser crops and compresses photos.
function isCompressedJpeg(data: Buffer): boolean {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return false;
  if (data[data.length - 2] !== 0xff || data[data.length - 1] !== 0xd9) return false;
  let offset = 2;
  while (offset + 3 < data.length) {
    if (data[offset] !== 0xff) return false;
    const marker = data[offset + 1];
    if (marker === 0xff) {
      offset++;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return false;
    const length = data.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > data.length) return false;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8) return false;
      return data.readUInt16BE(offset + 5) === 256 && data.readUInt16BE(offset + 7) === 256;
    }
    offset += 2 + length;
  }
  return false;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const signature = await prisma.signature.findUnique({ where: { id } });
    if (!signature || signature.userId !== user.id) throw new AppError("Подпись не найдена", 404);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Выберите изображение");
    if (file.size > 512 * 1024) throw new AppError("Обрезанное фото слишком большое");
    const output = Buffer.from(await file.arrayBuffer());
    if (file.type !== "image/jpeg" || !isCompressedJpeg(output)) {
      throw new AppError("Выберите JPEG, PNG или WebP и обрежьте фото до 256 × 256");
    }

    const dir = uploadDir();
    await mkdir(dir, { recursive: true });
    const filename = `sig-${signature.id}-${randomUUID()}.jpg`;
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
