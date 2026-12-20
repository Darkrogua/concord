import { prisma } from "./prisma";

export async function logActivity(input: {
  userId?: string | null;
  signatureId?: string | null;
  action: string;
  modelType: string;
  modelId: string;
  changes?: unknown;
}) {
  await prisma.activityLog.create({
    data: {
      userId: input.userId ?? null,
      signatureId: input.signatureId ?? null,
      action: input.action,
      modelType: input.modelType,
      modelId: input.modelId,
      changes: input.changes as object | undefined,
    },
  });
}
