import { isPublicationAfterDeadline, PUBLICATION_ORDER_ERROR } from "./timezone";
import { randomBytes } from "crypto";
import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";
import { AppError } from "./errors";
import { activeSignature } from "./auth";
import { logActivity } from "./activity";
import { notifyAgreementPublished, notifySectionReset } from "./notify";
import {
  agreementApproved,
  sectionApproved,
  sectionRejected,
  STATUS_LABELS,
  validateVote,
  type VoteValue,
} from "./rules";

const agreementInclude = {
  author: true,
  signature: true,
  project: true,
  favorites: true,
  sections: {
    orderBy: { order: "asc" as const },
    include: {
      participants: { include: { user: true, signature: true } },
      blocks: { orderBy: { order: "asc" as const }, include: { files: true } },
      votes: { include: { user: true, signature: true } },
    },
  },
};

export async function expireIfNeeded(agreementId: string) {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: { sections: true },
  });
  if (!agreement || agreement.status !== "awaiting") return agreement;
  if (agreement.deadline.getTime() > Date.now()) return agreement;

  const allApproved = agreementApproved(agreement.sections.map((section) => section.isApproved));
  return prisma.agreement.update({
    where: { id: agreementId },
    data: {
      status: allApproved ? "completed" : "expired",
      isApproved: allApproved,
      completedAt: new Date(),
    },
  });
}

export async function refreshSection(sectionId: string) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { participants: true, votes: true, agreement: { include: { sections: true } } },
  });
  if (!section) return;

  const yesCount = section.votes.filter((vote) => vote.vote === "yes").length;
  const participantCount = section.participants.length;

  if (sectionApproved(yesCount, participantCount)) {
    await prisma.section.update({
      where: { id: sectionId },
      data: { isApproved: true, approvedAt: new Date() },
    });
  } else if (sectionRejected(section.votes.length, yesCount, participantCount)) {
    await prisma.section.update({
      where: { id: sectionId },
      data: { isApproved: false, approvedAt: new Date() },
    });
  }

  const agreement = await prisma.agreement.findUnique({
    where: { id: section.agreementId },
    include: { sections: true },
  });
  if (!agreement || agreement.status !== "awaiting") return;

  const flags = agreement.sections.map((item) => (item.id === sectionId
    ? (sectionApproved(yesCount, participantCount) ? true : sectionRejected(section.votes.length, yesCount, participantCount) ? false : item.isApproved)
    : item.isApproved));

  if (agreementApproved(flags)) {
    await prisma.agreement.update({
      where: { id: agreement.id },
      data: { status: "completed", isApproved: true, completedAt: new Date() },
    });
  } else if (flags.length > 0 && flags.every((flag) => flag !== null)) {
    await prisma.agreement.update({
      where: { id: agreement.id },
      data: { status: "completed", isApproved: false, completedAt: new Date() },
    });
  }
}

export async function resetSectionVotes(sectionId: string, actorId: string) {
  await prisma.vote.deleteMany({ where: { sectionId } });
  await prisma.section.update({
    where: { id: sectionId },
    data: { isApproved: null, approvedAt: null },
  });
  await logActivity({
    userId: actorId,
    action: "section.votes_reset",
    modelType: "Section",
    modelId: sectionId,
  });
  await notifySectionReset(sectionId);
}

function canSeeAgreement(
  agreement: { authorId: string; deletedAt: Date | null; sections: { participants: { userId: string }[] }[] },
  userId: string | null,
) {
  if (!userId) return false;
  if (agreement.authorId === userId) return true;
  return agreement.sections.some((section) =>
    section.participants.some((participant) => participant.userId === userId),
  );
}

export async function serializeAgreement(
  agreementId: string,
  viewerId: string | null,
  options?: { publicView?: boolean },
) {
  await expireIfNeeded(agreementId);
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: agreementInclude,
  });
  if (!agreement) throw new AppError("Согласование не найдено", 404);

  const isAuthor = viewerId === agreement.authorId;
  const isParticipant = agreement.sections.some((section) =>
    section.participants.some((participant) => participant.userId === viewerId),
  );
  const publicView = Boolean(options?.publicView) || (!isAuthor && !isParticipant);

  if (!options?.publicView && viewerId && !canSeeAgreement(agreement, viewerId) && agreement.authorId !== viewerId) {
    // registered non-participants can still open by id only if they have the share flow;
    // list endpoints never return these. Direct open is allowed as read-only info.
  }

  const favorite = viewerId
    ? agreement.favorites.some((item) => item.userId === viewerId)
    : false;

  return {
    id: agreement.id,
    title: agreement.title,
    description: agreement.description,
    status: agreement.deletedAt ? "deleted" : agreement.status,
    statusLabel: STATUS_LABELS[agreement.deletedAt ? "deleted" : agreement.status] ?? agreement.status,
    deadline: agreement.deadline,
    publishDate: agreement.publishDate,
    isApproved: agreement.isApproved,
    completedAt: agreement.completedAt,
    publicToken: isAuthor ? agreement.publicToken : null,
    createdAt: agreement.createdAt,
    updatedAt: agreement.updatedAt,
    isAuthor,
    isFavorite: favorite,
    favoritedAt: viewerId ? agreement.favorites.find((item) => item.userId === viewerId)?.createdAt ?? null : null,
    isGuest: !viewerId,
    author: { id: agreement.author.id, name: agreement.author.name, photo: agreement.signature.photo },
    signature: agreement.signature,
    project: agreement.project,
    sections: agreement.sections.map((section) => {
      const ownVote = viewerId
        ? section.votes.find((vote) => vote.userId === viewerId) ?? null
        : null;
      const isSectionParticipant = Boolean(
        viewerId && section.participants.some((participant) => participant.userId === viewerId),
      );
      const showOthers =
        !publicView &&
        (isAuthor ||
          (section.participantsSeeEachOther && (section.showResultsBeforeVote || Boolean(ownVote))));
      const canVote =
        Boolean(viewerId) &&
        isSectionParticipant &&
        !ownVote &&
        agreement.status === "awaiting" &&
        agreement.deadline.getTime() > Date.now() &&
        !agreement.deletedAt;

      return {
        id: section.id,
        name: section.name,
        order: section.order,
        completionCondition: section.completionCondition,
        showResultsBeforeVote: section.showResultsBeforeVote,
        participantsSeeEachOther: section.participantsSeeEachOther,
        isApproved: publicView ? null : section.isApproved,
        progress: publicView
          ? null
          : {
              yes: section.votes.filter((vote) => vote.vote === "yes").length,
              total: section.participants.length,
            },
        canVote,
        ownVote: ownVote?.vote ?? null,
        participants: publicView
          ? []
          : section.participants.map((participant) => ({
              id: participant.id,
              userId: participant.userId,
              signatureId: participant.signatureId,
              photo: participant.signature.photo,
              user: {
                id: participant.user.id,
                name: participant.user.name,
                email: participant.user.email,
                photo: participant.signature.photo,
              },
            })),
        blocks: section.blocks.map((block) => ({
          id: block.id,
          type: block.type,
          title: block.title,
          content: block.content,
          order: block.order,
          files: block.files.map((file) => ({
            id: file.id,
            name: file.name,
            size: file.size,
            mimeType: file.mimeType,
          })),
        })),
        votes: publicView
          ? []
          : section.votes
              .filter((vote) => showOthers || vote.userId === viewerId)
              .map((vote) => ({
                id: vote.id,
                user: { id: vote.user.id, name: vote.user.name, photo: vote.signature.photo },
                photo: vote.signature.photo,
                vote: vote.vote,
                comment: isAuthor ? vote.comment : vote.userId === viewerId ? vote.comment : null,
                isOwn: vote.userId === viewerId,
                createdAt: vote.createdAt,
              })),
      };
    }),
  };
}


async function listByWhere(userId: string, base: Prisma.AgreementWhereInput, query: URLSearchParams) {
  const q = query.get("q")?.trim();
  const sort = query.get("sort") || "newest";
  const where: Prisma.AgreementWhereInput = q
    ? {
        AND: [
          base,
          {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { author: { name: { contains: q } } },
              { sections: { some: { name: { contains: q } } } },
            ],
          },
        ],
      }
    : base;
  const agreements = await prisma.agreement.findMany({
    where,
    include: agreementInclude,
    orderBy:
      sort === "deadline"
        ? { deadline: "asc" }
        : sort === "activity"
          ? { updatedAt: "desc" }
          : sort === "oldest"
            ? { createdAt: "asc" }
            : { createdAt: "desc" },
  });
  const data = [];
  for (const agreement of agreements) {
    data.push(await serializeAgreement(agreement.id, userId));
  }
  return data;
}

export async function listAgreements(userId: string, query: URLSearchParams) {
  const groupId = query.get("groupId");
  if (groupId) {
    const saved = await prisma.agreementGroup.findFirst({ where: { id: groupId, userId } });
    if (!saved) throw new AppError("Группа не найдена", 404);
    const { parseGroupFilters, filtersToWhere } = await import("./agreement-filters");
    const parsed = parseGroupFilters(saved.filters);
    if (parsed.ok || !saved.slug) {
      const owner = await prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } });
      const where = filtersToWhere(parsed.ok ? saved.filters : { version: 1, conditions: [] }, userId, owner?.timezone);
      return listByWhere(userId, where, query);
    }
    query = new URLSearchParams(query);
    query.set("group", saved.slug || parsed.legacyGroup || "incoming");
  }
  const group = query.get("group") || "incoming";
  const q = query.get("q")?.trim();
  const sort = query.get("sort") || "newest";
  const projectId = query.get("projectId") || undefined;
  const status = query.get("status") || undefined;

  const where: Record<string, unknown> = {};

  if (group === "outgoing") {
    where.authorId = userId;
    where.deletedAt = null;
  } else if (group === "favorites") {
    where.favorites = { some: { userId } };
    where.deletedAt = null;
  } else if (group === "trash") {
    where.authorId = userId;
    where.deletedAt = { not: null };
  } else if (group === "archive") {
    where.status = "archived";
    where.deletedAt = null;
    where.OR = [
      { authorId: userId },
      { sections: { some: { participants: { some: { userId } } } } },
    ];
  } else if (group === "completed") {
    where.status = { in: ["completed", "expired"] };
    where.deletedAt = null;
    where.OR = [
      { authorId: userId },
      { sections: { some: { participants: { some: { userId } } } } },
    ];
  } else if (group === "running") {
    where.status = "awaiting";
    where.deletedAt = null;
    where.OR = [
      { authorId: userId },
      { sections: { some: { participants: { some: { userId } } } } },
    ];
  } else if (group === "all") {
    where.deletedAt = null;
    where.OR = [
      { authorId: userId },
      { sections: { some: { participants: { some: { userId } } } } },
    ];
  } else {
    where.status = "awaiting";
    where.deletedAt = null;
    where.sections = {
      some: {
        participants: { some: { userId } },
        votes: { none: { userId } },
      },
    };
  }

  if (status && group !== "trash") where.status = status;
  if (projectId) where.projectId = projectId;
  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q } },
          { description: { contains: q } },
          { author: { name: { contains: q } } },
          { sections: { some: { name: { contains: q } } } },
        ],
      },
    ];
  }

  const agreements = await prisma.agreement.findMany({
    where,
    include: agreementInclude,
    orderBy:
      sort === "deadline"
        ? { deadline: "asc" }
        : sort === "activity"
          ? { updatedAt: "desc" }
          : sort === "oldest"
            ? { createdAt: "asc" }
            : { createdAt: "desc" },
  });

  const data = [];
  for (const agreement of agreements) {
    data.push(await serializeAgreement(agreement.id, userId));
  }
  return data;
}

export async function createAgreement(
  userId: string,
  data: {
    title: string;
    description?: string | null;
    deadline: string;
    publishDate?: string | null;
    projectId?: string | null;
  },
) {
  if (isPublicationAfterDeadline(data.deadline, data.publishDate)) {
    throw new AppError(PUBLICATION_ORDER_ERROR, 400);
  }
  const signature = await activeSignature(userId);
  const agreement = await prisma.agreement.create({
    data: {
      title: data.title,
      description: data.description ?? null,
      authorId: userId,
      signatureId: signature.id,
      projectId: data.projectId ?? null,
      deadline: new Date(data.deadline),
      publishDate: data.publishDate ? new Date(data.publishDate) : null,
      status: "draft",
      publicToken: randomBytes(16).toString("hex"),
    },
  });
  await prisma.section.create({
    data: { agreementId: agreement.id, name: "Раздел 1", order: 1 },
  });
  await logActivity({
    userId,
    signatureId: signature.id,
    action: "agreement.created",
    modelType: "Agreement",
    modelId: agreement.id,
  });
  return serializeAgreement(agreement.id, userId);
}

export async function updateAgreement(
  agreementId: string,
  userId: string,
  data: {
    title?: string;
    description?: string | null;
    deadline?: string;
    publishDate?: string | null;
    projectId?: string | null;
  },
) {
  const agreement = await prisma.agreement.findUnique({ where: { id: agreementId } });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  if (agreement.status !== "draft") throw new AppError("Редактировать целиком можно только черновик");
  const nextDeadline = data.deadline ? new Date(data.deadline) : agreement.deadline;
  const nextPublishDate = data.publishDate === undefined ? agreement.publishDate : data.publishDate ? new Date(data.publishDate) : null;
  if (isPublicationAfterDeadline(nextDeadline, nextPublishDate)) {
    throw new AppError(PUBLICATION_ORDER_ERROR, 400);
  }

  await prisma.agreement.update({
    where: { id: agreementId },
    data: {
      title: data.title ?? agreement.title,
      description: data.description === undefined ? agreement.description : data.description,
      deadline: data.deadline ? new Date(data.deadline) : agreement.deadline,
      publishDate:
        data.publishDate === undefined
          ? agreement.publishDate
          : data.publishDate
            ? new Date(data.publishDate)
            : null,
      projectId: data.projectId === undefined ? agreement.projectId : data.projectId,
    },
  });
  return serializeAgreement(agreementId, userId);
}

export async function publishAgreement(agreementId: string, userId: string) {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: { sections: { include: { participants: true } } },
  });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  if (agreement.status !== "draft") throw new AppError("Запустить можно только черновик");
  if (agreement.sections.length < 1) throw new AppError("Нужен хотя бы один раздел");
  if (agreement.sections.some((section) => section.participants.length < 1)) {
    throw new AppError("В каждом разделе нужен хотя бы один согласователь");
  }

  const scheduled = agreement.publishDate && agreement.publishDate.getTime() > Date.now();
  await prisma.agreement.update({
    where: { id: agreementId },
    data: {
      status: scheduled ? "draft" : "awaiting",
      publishDate: scheduled ? agreement.publishDate : new Date(),
      publicToken: agreement.publicToken ?? randomBytes(16).toString("hex"),
    },
  });

  if (!scheduled) await notifyAgreementPublished(agreementId);
  await logActivity({
    userId,
    action: "agreement.published",
    modelType: "Agreement",
    modelId: agreementId,
  });
  return serializeAgreement(agreementId, userId);
}

export async function softDeleteAgreement(agreementId: string, userId: string) {
  const agreement = await prisma.agreement.findUnique({ where: { id: agreementId } });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  await prisma.agreement.update({
    where: { id: agreementId },
    data: { status: "deleted", deletedAt: new Date() },
  });
}

export async function restoreAgreement(agreementId: string, userId: string) {
  const agreement = await prisma.agreement.findUnique({ where: { id: agreementId } });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  const restoredStatus =
    agreement.completedAt && agreement.isApproved === true
      ? "completed"
      : agreement.completedAt
        ? "expired"
        : agreement.publishDate && agreement.publishDate.getTime() <= Date.now()
          ? "awaiting"
          : "draft";
  await prisma.agreement.update({
    where: { id: agreementId },
    data: { deletedAt: null, status: restoredStatus === "awaiting" && agreement.deadline < new Date() ? "expired" : restoredStatus },
  });
  return serializeAgreement(agreementId, userId);
}

export async function archiveAgreement(agreementId: string, userId: string) {
  const agreement = await prisma.agreement.findUnique({ where: { id: agreementId } });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  await prisma.agreement.update({
    where: { id: agreementId },
    data: { status: "archived" },
  });
  return serializeAgreement(agreementId, userId);
}

export async function restartAgreement(agreementId: string, userId: string) {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: { sections: true },
  });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  if (!["completed", "expired", "archived"].includes(agreement.status)) {
    throw new AppError("Перезапуск доступен после завершения");
  }
  for (const section of agreement.sections) {
    await prisma.vote.deleteMany({ where: { sectionId: section.id } });
    await prisma.section.update({
      where: { id: section.id },
      data: { isApproved: null, approvedAt: null },
    });
  }
  await prisma.agreement.update({
    where: { id: agreementId },
    data: { status: "draft", isApproved: null, completedAt: null, publishDate: null },
  });
  return serializeAgreement(agreementId, userId);
}

export async function duplicateAgreement(agreementId: string, userId: string) {
  const source = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: {
      sections: { include: { participants: true, blocks: { include: { files: true } } } },
    },
  });
  if (!source) throw new AppError("Согласование не найдено", 404);
  const signature = await activeSignature(userId);

  const copy = await prisma.agreement.create({
    data: {
      title: `${source.title} (копия)`,
      description: source.description,
      authorId: userId,
      signatureId: signature.id,
      projectId: source.projectId,
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: "draft",
      publicToken: randomBytes(16).toString("hex"),
    },
  });

  for (const section of source.sections) {
    const sectionCopy = await prisma.section.create({
      data: {
        agreementId: copy.id,
        name: section.name,
        order: section.order,
        completionCondition: section.completionCondition,
        showResultsBeforeVote: section.showResultsBeforeVote,
        participantsSeeEachOther: section.participantsSeeEachOther,
      },
    });
    for (const participant of section.participants) {
      await prisma.sectionParticipant.create({
        data: {
          sectionId: sectionCopy.id,
          userId: participant.userId,
          signatureId: participant.signatureId,
        },
      });
    }
    for (const block of section.blocks) {
      await prisma.informationBlock.create({
        data: {
          sectionId: sectionCopy.id,
          type: block.type,
          title: block.title,
          content: block.content ?? {},
          order: block.order,
        },
      });
    }
  }

  return serializeAgreement(copy.id, userId);
}

export async function toggleFavorite(agreementId: string, userId: string) {
  const existing = await prisma.favorite.findUnique({
    where: { userId_agreementId: { userId, agreementId } },
  });
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    return false;
  }
  await prisma.favorite.create({ data: { userId, agreementId } });
  return true;
}

export async function submitVote(
  sectionId: string,
  userId: string,
  vote: VoteValue,
  comment?: string | null,
) {
  const signature = await activeSignature(userId);
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { agreement: true, participants: true, votes: true },
  });
  if (!section) throw new AppError("Раздел не найден", 404);
  await expireIfNeeded(section.agreementId);
  const agreement = await prisma.agreement.findUnique({ where: { id: section.agreementId } });
  if (!agreement) throw new AppError("Согласование не найдено", 404);

  const error = validateVote({
    status: agreement.status,
    deadline: agreement.deadline,
    isParticipant: section.participants.some((item) => item.userId === userId),
    alreadyVoted: section.votes.some((item) => item.userId === userId),
    vote,
    comment,
  });
  if (error) throw new AppError(error);

  await prisma.vote.create({
    data: {
      sectionId,
      userId,
      signatureId: signature.id,
      vote,
      comment: vote === "no" ? comment?.trim() : null,
    },
  });
  await logActivity({
    userId,
    signatureId: signature.id,
    action: "vote.submitted",
    modelType: "Vote",
    modelId: sectionId,
    changes: { vote },
  });
  await refreshSection(sectionId);
  return serializeAgreement(section.agreementId, userId);
}

export async function assertAuthorCanEditStructure(agreementId: string, userId: string) {
  const agreement = await prisma.agreement.findUnique({ where: { id: agreementId } });
  if (!agreement || agreement.authorId !== userId) throw new AppError("Недостаточно прав", 403);
  if (!["draft", "awaiting"].includes(agreement.status) || agreement.deletedAt) {
    throw new AppError("Согласование нельзя менять в текущем статусе");
  }
  return agreement;
}
