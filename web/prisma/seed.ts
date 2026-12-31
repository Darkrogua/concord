import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

const prisma = new PrismaClient();

async function setupUser(name: string, email: string) {
  const passwordHash = await bcrypt.hash("password", 10);
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, emailVerifiedAt: new Date() },
    create: { name, email, passwordHash, emailVerifiedAt: new Date() },
  });

  const existing = await prisma.signature.findFirst({ where: { userId: user.id } });
  if (!existing) {
    await prisma.signature.create({
      data: { userId: user.id, name: "Основная", isActive: true },
    });
    await prisma.agreementGroup.createMany({
      data: [
        ["Входящие", "incoming"],
        ["Исходящие", "outgoing"],
        ["Запущенные", "running"],
        ["Все", "all"],
        ["Избранное", "favorites"],
        ["Корзина", "trash"],
        ["Завершенные", "completed"],
      ].map(([groupName, slug]) => ({
        userId: user.id,
        name: groupName,
        slug,
        isDefault: true,
        filters: { group: slug },
      })),
    });
  }
  return user;
}

async function main() {
  const author = await setupUser("Автор", "author@concord.local");
  const approver = await setupUser("Согласователь", "approver@concord.local");
  const lawyer = await setupUser("Юрист", "lawyer@concord.local");

  const authorSignature = await prisma.signature.findFirstOrThrow({ where: { userId: author.id } });
  const approverSignature = await prisma.signature.findFirstOrThrow({ where: { userId: approver.id } });
  const lawyerSignature = await prisma.signature.findFirstOrThrow({ where: { userId: lawyer.id } });

  const existing = await prisma.agreement.findFirst({ where: { title: "Договор аренды офиса" } });
  if (!existing) {
    const agreement = await prisma.agreement.create({
      data: {
        title: "Договор аренды офиса",
        description: "Согласование условий аренды корпуса Б.",
        authorId: author.id,
        signatureId: authorSignature.id,
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: "awaiting",
        publishDate: new Date(),
        publicToken: randomBytes(16).toString("hex"),
      },
    });

    const section = await prisma.section.create({
      data: {
        agreementId: agreement.id,
        name: "Коммерческие условия",
        order: 1,
        participantsSeeEachOther: true,
        showResultsBeforeVote: false,
      },
    });

    await prisma.informationBlock.create({
      data: {
        sectionId: section.id,
        type: "text",
        title: "Предмет",
        content: { body: "Аренда офиса 120 м², срок 11 месяцев, индексация 5%." },
        order: 1,
      },
    });

    await prisma.sectionParticipant.createMany({
      data: [
        { sectionId: section.id, userId: approver.id, signatureId: approverSignature.id },
        { sectionId: section.id, userId: lawyer.id, signatureId: lawyerSignature.id },
      ],
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
