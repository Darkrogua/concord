import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { AppError } from "./errors";

const COOKIE = "concord_session";

function secret() {
  return new TextEncoder().encode(
    process.env.SESSION_SECRET || "concord-mvp-dev-secret-change-me",
  );
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());

  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSessionUserId() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    include: { signatures: { orderBy: { createdAt: "asc" } } },
  });
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new AppError("Нужно войти в аккаунт", 401);
  return user;
}

export function publicUser(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>) {
  const active = user.signatures.find((item) => item.isActive) ?? user.signatures[0] ?? null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    theme: user.theme,
    timezone: user.timezone,
    emailVerifiedAt: user.emailVerifiedAt,
    signatures: user.signatures,
    activeSignature: active,
  };
}

export async function activeSignature(userId: string) {
  const signature =
    (await prisma.signature.findFirst({ where: { userId, isActive: true } })) ??
    (await prisma.signature.findFirst({ where: { userId } }));
  if (!signature) throw new AppError("Нет активной подписи");
  return signature;
}
