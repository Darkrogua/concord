import { execSync } from "child_process";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { beforeAll, describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "concord-revisions-"));
const db = path.join(dir, "test.db");
process.env.DATABASE_URL = "file:" + db;

describe("история изменений согласования", () => {
  beforeAll(() => {
    execSync("npx prisma db push --skip-generate", {
      cwd: path.resolve(__dirname, "../.."),
      env: { ...process.env, DATABASE_URL: "file:" + db },
      stdio: "pipe",
    });
  });

  it("создаёт ревизию и объединяет частые сохранения одного автора", async () => {
    const { prisma } = await import("./prisma");
    const { recordAgreementRevision, listAgreementRevisions } = await import("./revisions");
    const user = await prisma.user.create({
      data: { name: "Автор", email: "rev-author@example.test", passwordHash: "x" },
    });
    const signature = await prisma.signature.create({
      data: { userId: user.id, name: "Автор", isActive: true },
    });
    const agreement = await prisma.agreement.create({
      data: {
        title: "История",
        authorId: user.id,
        signatureId: signature.id,
        deadline: new Date(Date.now() + 86400000),
        sections: { create: { name: "Раздел 1", order: 1 } },
      },
    });
    await recordAgreementRevision(agreement.id, user.id);
    await prisma.agreement.update({ where: { id: agreement.id }, data: { title: "История 2" } });
    await recordAgreementRevision(agreement.id, user.id);
    const rows = await prisma.agreementRevision.findMany({ where: { agreementId: agreement.id } });
    expect(rows).toHaveLength(1);
    const listed = await listAgreementRevisions(agreement.id, user.id);
    expect(listed[0].summary.length).toBeGreaterThan(0);
    const snapshot = rows[0].snapshot as { title: string };
    expect(snapshot.title).toBe("История 2");
  });

  it("восстанавливает удалённый раздел и пишет новую ревизию", async () => {
    const { prisma } = await import("./prisma");
    const { recordAgreementRevision, restoreAgreementRevision } = await import("./revisions");
    const user = await prisma.user.create({
      data: { name: "Автор 2", email: "rev-author2@example.test", passwordHash: "x" },
    });
    const signature = await prisma.signature.create({
      data: { userId: user.id, name: "Автор 2", isActive: true },
    });
    const agreement = await prisma.agreement.create({
      data: {
        title: "Восстановление",
        authorId: user.id,
        signatureId: signature.id,
        deadline: new Date(Date.now() + 86400000),
        sections: { create: { name: "Важный раздел", order: 1 } },
      },
    });
    const section = await prisma.section.findFirstOrThrow({ where: { agreementId: agreement.id } });
    await prisma.informationBlock.create({
      data: { sectionId: section.id, type: "text", title: "Текст", content: { text: "содержимое" }, order: 1 },
    });
    const saved = await recordAgreementRevision(agreement.id, user.id);
    await prisma.agreementRevision.update({
      where: { id: saved.id },
      data: { updatedAt: new Date(Date.now() - 3 * 60 * 1000) },
    });
    await prisma.section.delete({ where: { id: section.id } });
    await recordAgreementRevision(agreement.id, user.id);
    await prisma.agreementRevision.update({
      where: { id: saved.id },
      data: { updatedAt: new Date(Date.now() - 3 * 60 * 1000) },
    });
    await restoreAgreementRevision(agreement.id, saved.id, user.id);
    const restored = await prisma.section.findUnique({
      where: { id: section.id },
      include: { blocks: true },
    });
    expect(restored?.name).toBe("Важный раздел");
    expect(restored?.blocks).toHaveLength(1);
    const revisions = await prisma.agreementRevision.findMany({
      where: { agreementId: agreement.id },
      orderBy: { createdAt: "asc" },
    });
    expect(revisions.at(-1)?.summary).toBe("Восстановлена версия");
  });

  it("не отдаёт историю пользователю без права редактирования", async () => {
    const { prisma } = await import("./prisma");
    const { listAgreementRevisions } = await import("./revisions");
    const author = await prisma.user.create({
      data: { name: "Автор 3", email: "rev-author3@example.test", passwordHash: "x" },
    });
    const other = await prisma.user.create({
      data: { name: "Другой", email: "rev-other@example.test", passwordHash: "x" },
    });
    const signature = await prisma.signature.create({
      data: { userId: author.id, name: "Автор 3", isActive: true },
    });
    const agreement = await prisma.agreement.create({
      data: {
        title: "Права",
        authorId: author.id,
        signatureId: signature.id,
        deadline: new Date(Date.now() + 86400000),
      },
    });
    await expect(listAgreementRevisions(agreement.id, other.id)).rejects.toThrow("Недостаточно прав");
  });
});
