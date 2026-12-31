import { recordAgreementRevision } from "@/lib/revisions";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/api";
import { assertAuthorCanEditStructure, resetSectionVotes, serializeAgreement } from "@/lib/agreements";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";

const ALLOWED = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/json",
  "text/plain",
  "text/csv",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const block = await prisma.informationBlock.findUnique({
      where: { id },
      include: { section: true },
    });
    if (!block) throw new AppError("Блок не найден", 404);
    const agreement = await assertAuthorCanEditStructure(block.section.agreementId, user.id);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("Выберите файл");
    if (file.size > 50 * 1024 * 1024) throw new AppError("Файл не больше 50 МБ");
    if (file.type && !ALLOWED.includes(file.type) && !file.name.match(/\.(pdf|docx?|xlsx?|json|txt|csv|png|jpe?g|webp|gif)$/i)) {
      throw new AppError("Неподдерживаемый формат файла");
    }

    const uploadDir = process.env.UPLOAD_DIR || "./uploads";
    await mkdir(uploadDir, { recursive: true });
    const stored = `${randomBytes(12).toString("hex")}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const fullPath = path.join(uploadDir, stored);
    await writeFile(fullPath, Buffer.from(await file.arrayBuffer()));

    await prisma.storedFile.create({
      data: {
        blockId: id,
        name: file.name,
        path: stored,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
      },
    });
    if (agreement.status === "awaiting") await resetSectionVotes(block.sectionId, user.id);
    await recordAgreementRevision(block.section.agreementId, user.id);
    return Response.json({ data: await serializeAgreement(block.section.agreementId, user.id) }, { status: 201 });
  });
}
