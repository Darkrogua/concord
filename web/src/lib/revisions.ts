import { prisma } from "./prisma";
import { AppError } from "./errors";
import { activeSignature } from "./auth";
import { assertAuthorCanEditStructure, resetSectionVotes, serializeAgreement } from "./agreements";
import type { Prisma } from "@prisma/client";

const MERGE_MS = 2 * 60 * 1000;

export type RevisionSnapshot = {
  title: string;
  description: string | null;
  deadline: string;
  publishDate: string | null;
  projectId: string | null;
  status: string;
  sections: {
    id: string;
    name: string;
    order: number;
    completionCondition: string;
    showResultsBeforeVote: boolean;
    participantsSeeEachOther: boolean;
    participants: { userId: string; signatureId: string }[];
    blocks: {
      id: string;
      type: string;
      title: string | null;
      content: Prisma.JsonValue;
      order: number;
      files: { id: string; name: string; path: string; size: number; mimeType: string }[];
    }[];
  }[];
};

export async function captureSnapshot(agreementId: string): Promise<RevisionSnapshot> {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: {
      sections: {
        orderBy: { order: "asc" },
        include: {
          participants: true,
          blocks: { orderBy: { order: "asc" }, include: { files: true } },
        },
      },
    },
  });
  if (!agreement) throw new AppError("Согласование не найдено", 404);
  return {
    title: agreement.title,
    description: agreement.description,
    deadline: agreement.deadline.toISOString(),
    publishDate: agreement.publishDate ? agreement.publishDate.toISOString() : null,
    projectId: agreement.projectId,
    status: agreement.status,
    sections: agreement.sections.map((section) => ({
      id: section.id,
      name: section.name,
      order: section.order,
      completionCondition: section.completionCondition,
      showResultsBeforeVote: section.showResultsBeforeVote,
      participantsSeeEachOther: section.participantsSeeEachOther,
      participants: section.participants.map((item) => ({ userId: item.userId, signatureId: item.signatureId })),
      blocks: section.blocks.map((block) => ({
        id: block.id,
        type: block.type,
        title: block.title,
        content: block.content,
        order: block.order,
        files: block.files.map((file) => ({
          id: file.id,
          name: file.name,
          path: file.path,
          size: file.size,
          mimeType: file.mimeType,
        })),
      })),
    })),
  };
}

function stable(value: unknown): string {
  return JSON.stringify(value);
}

export function describeSnapshotChange(before: RevisionSnapshot | null, after: RevisionSnapshot, forced?: string) {
  if (forced) return forced;
  if (!before) return "Сохранена версия согласования";
  const parts: string[] = [];
  if (
    before.title !== after.title ||
    before.description !== after.description ||
    before.deadline !== after.deadline ||
    before.publishDate !== after.publishDate ||
    before.projectId !== after.projectId
  ) {
    parts.push("изменены параметры");
  }
  if (before.status !== after.status) parts.push("изменён статус");
  const beforeIds = new Set(before.sections.map((section) => section.id));
  const afterIds = new Set(after.sections.map((section) => section.id));
  const added = after.sections.filter((section) => !beforeIds.has(section.id));
  const removed = before.sections.filter((section) => !afterIds.has(section.id));
  if (added.length) parts.push(added.length === 1 ? "добавлен раздел" : "добавлены разделы");
  if (removed.length) parts.push(removed.length === 1 ? "удалён раздел" : "удалены разделы");
  let renamed = false;
  let blocks = false;
  let participants = false;
  for (const section of after.sections) {
    const prev = before.sections.find((item) => item.id === section.id);
    if (!prev) continue;
    if (prev.name !== section.name || prev.showResultsBeforeVote !== section.showResultsBeforeVote || prev.participantsSeeEachOther !== section.participantsSeeEachOther) renamed = true;
    if (stable(prev.blocks) !== stable(section.blocks)) blocks = true;
    if (stable(prev.participants) !== stable(section.participants)) participants = true;
  }
  if (renamed) parts.push("изменён раздел");
  if (blocks) parts.push("изменены блоки");
  if (participants) parts.push("изменены участники");
  if (parts.length === 0) return "Изменено согласование";
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function shouldMergeRevision(
  last: { authorId: string; updatedAt: Date; summary: string } | null,
  authorId: string,
  summary: string,
  now = new Date(),
) {
  if (!last) return false;
  if (last.authorId !== authorId) return false;
  if (summary.startsWith("Запуск") || summary.startsWith("Восстановлена")) return false;
  if (last.summary.startsWith("Запуск") || last.summary.startsWith("Восстановлена")) return false;
  return now.getTime() - last.updatedAt.getTime() <= MERGE_MS;
}

export async function recordAgreementRevision(agreementId: string, userId: string, summary?: string) {
  const snapshot = await captureSnapshot(agreementId);
  const signature = await activeSignature(userId);
  const last = await prisma.agreementRevision.findFirst({
    where: { agreementId },
    orderBy: { updatedAt: "desc" },
  });
  const previous = last ? (last.snapshot as unknown as RevisionSnapshot) : null;
  const text = describeSnapshotChange(previous, snapshot, summary);
  const removedSomething = Boolean(
    previous &&
      (previous.sections.some((section) => !snapshot.sections.some((item) => item.id === section.id)) ||
        previous.sections.some((section) => {
          const next = snapshot.sections.find((item) => item.id === section.id);
          return next ? section.blocks.some((block) => !next.blocks.some((item) => item.id === block.id)) : false;
        })),
  );
  if (last && !removedSomething && shouldMergeRevision(last, userId, text)) {
    const base = await prisma.agreementRevision.findFirst({
      where: { agreementId, id: { not: last.id } },
      orderBy: { updatedAt: "desc" },
    });
    const mergedSummary = describeSnapshotChange(base ? (base.snapshot as unknown as RevisionSnapshot) : null, snapshot);
    return prisma.agreementRevision.update({
      where: { id: last.id },
      data: {
        snapshot: snapshot as unknown as Prisma.InputJsonValue,
        summary: mergedSummary,
        signatureId: signature.id,
      },
    });
  }
  return prisma.agreementRevision.create({
    data: {
      agreementId,
      authorId: userId,
      signatureId: signature.id,
      summary: text,
      snapshot: snapshot as unknown as Prisma.InputJsonValue,
    },
  });
}

async function requireEditor(agreementId: string, userId: string) {
  return assertAuthorCanEditStructure(agreementId, userId);
}

export async function listAgreementRevisions(agreementId: string, userId: string) {
  await requireEditor(agreementId, userId);
  const rows = await prisma.agreementRevision.findMany({
    where: { agreementId },
    orderBy: { createdAt: "desc" },
    include: { author: { select: { name: true } }, signature: { select: { name: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    authorName: row.signature?.name || row.author.name,
  }));
}

export async function getAgreementRevision(agreementId: string, revisionId: string, userId: string) {
  await requireEditor(agreementId, userId);
  const row = await prisma.agreementRevision.findFirst({
    where: { id: revisionId, agreementId },
    include: { author: { select: { name: true } }, signature: { select: { name: true } } },
  });
  if (!row) throw new AppError("Версия не найдена", 404);
  return {
    id: row.id,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
    authorName: row.signature?.name || row.author.name,
    snapshot: row.snapshot as unknown as RevisionSnapshot,
  };
}

export async function sectionsWithVotesAffected(agreementId: string, snapshot: RevisionSnapshot) {
  const current = await prisma.section.findMany({
    where: { agreementId },
    include: { votes: true, participants: true, blocks: { include: { files: true } } },
  });
  const target = new Map(snapshot.sections.map((section) => [section.id, section]));
  const affected: { id: string; name: string; votes: number }[] = [];
  for (const section of current) {
    if (section.votes.length === 0) continue;
    const next = target.get(section.id);
    if (!next) {
      affected.push({ id: section.id, name: section.name, votes: section.votes.length });
      continue;
    }
    const currentShape = {
      name: section.name,
      order: section.order,
      completionCondition: section.completionCondition,
      showResultsBeforeVote: section.showResultsBeforeVote,
      participantsSeeEachOther: section.participantsSeeEachOther,
      participants: section.participants.map((item) => ({ userId: item.userId, signatureId: item.signatureId })),
      blocks: section.blocks.map((block) => ({
        id: block.id,
        type: block.type,
        title: block.title,
        content: block.content,
        order: block.order,
        files: block.files.map((file) => ({ id: file.id, name: file.name, path: file.path, size: file.size, mimeType: file.mimeType })),
      })),
    };
    const nextShape = {
      name: next.name,
      order: next.order,
      completionCondition: next.completionCondition,
      showResultsBeforeVote: next.showResultsBeforeVote,
      participantsSeeEachOther: next.participantsSeeEachOther,
      participants: next.participants,
      blocks: next.blocks,
    };
    if (stable(currentShape) !== stable(nextShape)) {
      affected.push({ id: section.id, name: section.name, votes: section.votes.length });
    }
  }
  return affected;
}

export async function restoreAgreementRevision(
  agreementId: string,
  revisionId: string,
  userId: string,
  confirmVoteReset = false,
) {
  const agreement = await requireEditor(agreementId, userId);
  const row = await prisma.agreementRevision.findFirst({ where: { id: revisionId, agreementId } });
  if (!row) throw new AppError("Версия не найдена", 404);
  const snapshot = row.snapshot as unknown as RevisionSnapshot;
  const affected = agreement.status === "awaiting" ? await sectionsWithVotesAffected(agreementId, snapshot) : [];
  if (affected.length > 0 && !confirmVoteReset) {
    throw new AppError(
      "Восстановление сбросит голоса в разделах: " + affected.map((item) => item.name).join(", "),
      409,
    );
  }

  const deadline = new Date(snapshot.deadline);
  const publishDate = snapshot.publishDate ? new Date(snapshot.publishDate) : null;
  await prisma.$transaction(async (tx) => {
    await tx.agreement.update({
      where: { id: agreementId },
      data: {
        title: snapshot.title,
        description: snapshot.description,
        deadline,
        publishDate,
        projectId: snapshot.projectId,
      },
    });
    const current = await tx.section.findMany({ where: { agreementId }, select: { id: true } });
    const keep = new Set(snapshot.sections.map((section) => section.id));
    for (const section of current) {
      if (!keep.has(section.id)) await tx.section.delete({ where: { id: section.id } });
    }
    for (const section of snapshot.sections) {
      const exists = await tx.section.findUnique({ where: { id: section.id } });
      if (exists && exists.agreementId !== agreementId) throw new AppError("Нельзя восстановить раздел", 409);
      if (!exists) {
        await tx.section.create({
          data: {
            id: section.id,
            agreementId,
            name: section.name,
            order: section.order,
            completionCondition: section.completionCondition,
            showResultsBeforeVote: section.showResultsBeforeVote,
            participantsSeeEachOther: section.participantsSeeEachOther,
          },
        });
      } else {
        await tx.section.update({
          where: { id: section.id },
          data: {
            name: section.name,
            order: section.order,
            completionCondition: section.completionCondition,
            showResultsBeforeVote: section.showResultsBeforeVote,
            participantsSeeEachOther: section.participantsSeeEachOther,
          },
        });
      }
      await tx.sectionParticipant.deleteMany({ where: { sectionId: section.id } });
      for (const participant of section.participants) {
        await tx.sectionParticipant.create({
          data: { sectionId: section.id, userId: participant.userId, signatureId: participant.signatureId },
        });
      }
      const blocks = await tx.informationBlock.findMany({ where: { sectionId: section.id }, select: { id: true } });
      const keepBlocks = new Set(section.blocks.map((block) => block.id));
      for (const block of blocks) {
        if (!keepBlocks.has(block.id)) await tx.informationBlock.delete({ where: { id: block.id } });
      }
      for (const block of section.blocks) {
        const existingBlock = await tx.informationBlock.findUnique({ where: { id: block.id } });
        if (!existingBlock) {
          await tx.informationBlock.create({
            data: {
              id: block.id,
              sectionId: section.id,
              type: block.type,
              title: block.title,
              content: block.content as Prisma.InputJsonValue,
              order: block.order,
            },
          });
        } else {
          await tx.informationBlock.update({
            where: { id: block.id },
            data: {
              sectionId: section.id,
              type: block.type,
              title: block.title,
              content: block.content as Prisma.InputJsonValue,
              order: block.order,
            },
          });
        }
        const files = await tx.storedFile.findMany({ where: { blockId: block.id }, select: { id: true } });
        const keepFiles = new Set(block.files.map((file) => file.id));
        for (const file of files) {
          if (!keepFiles.has(file.id)) await tx.storedFile.delete({ where: { id: file.id } });
        }
        for (const file of block.files) {
          const existingFile = await tx.storedFile.findUnique({ where: { id: file.id } });
          if (!existingFile) {
            await tx.storedFile.create({
              data: {
                id: file.id,
                blockId: block.id,
                name: file.name,
                path: file.path,
                size: file.size,
                mimeType: file.mimeType,
              },
            });
          }
        }
      }
    }
  });

  if (affected.length > 0) {
    for (const section of affected) {
      const still = await prisma.section.findUnique({ where: { id: section.id } });
      if (still) await resetSectionVotes(section.id, userId);
    }
  }

  await recordAgreementRevision(agreementId, userId, "Восстановлена версия");
  return serializeAgreement(agreementId, userId);
}
