import { prisma } from "./prisma";

export type SignatureLite = { photo?: string | null; isActive?: boolean; createdAt?: Date | string };

/** photo of the signature the user is currently acting as (active signature) */
export function activePhoto(signatures: SignatureLite[] | undefined | null): string | null {
  if (!signatures || signatures.length === 0) return null;
  const active = signatures.find((s) => s.isActive) ?? signatures[0];
  return active?.photo ?? null;
}

export function pickSignature<T extends SignatureLite>(signatures: T[] | undefined | null, preferredId?: string | null) {
  if (!signatures || signatures.length === 0) return undefined;
  if (preferredId) {
    const exact = signatures.find((s) => (s as unknown as { id?: string }).id === preferredId);
    if (exact) return exact;
  }
  return signatures.find((s) => s.isActive) ?? signatures[0];
}

/** Map userId -> signature photo (active signature), for list rendering */
export async function signaturePhotoMap(userIds: string[]) {
  const unique = [...new Set(userIds)].filter(Boolean);
  const map = new Map<string, string | null>();
  if (unique.length === 0) return map;
  const rows = await prisma.signature.findMany({
    where: { userId: { in: unique } },
    select: { userId: true, photo: true, isActive: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  const grouped = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = grouped.get(row.userId);
    if (list) list.push(row);
    else grouped.set(row.userId, [row]);
  }
  for (const [userId, list] of grouped) {
    map.set(userId, activePhoto(list));
  }
  return map;
}
