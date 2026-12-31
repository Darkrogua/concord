import { readFile } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { uploadDir } from "@/lib/uploads";
import path from "path";

const NAME_RE = /^[\w.-]+\.webp$/;

export async function GET(_: Request, context: { params: Promise<{ name: string }> }) {
  return handle(async () => {
    const { name } = await context.params;
    const decoded = decodeURIComponent(name || "");
    if (!NAME_RE.test(decoded)) throw new AppError("Фото не найдено", 404);

    const exists = await prisma.signature.findFirst({ where: { photo: decoded }, select: { id: true } });
    if (!exists) throw new AppError("Фото не найдено", 404);

    let buffer: Buffer;
    try {
      buffer = await readFile(path.join(uploadDir(), decoded));
    } catch {
      throw new AppError("Фото не найдено", 404);
    }

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  });
}
