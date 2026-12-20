import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { sendMail } from "./mail";

export async function notifyUser(
  userId: string,
  type: string,
  title: string,
  message: string,
  data?: Record<string, unknown>,
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  await prisma.notification.create({
    data: { userId, type, title, message, data: (data as Prisma.InputJsonValue) ?? undefined },
  });

  await sendMail(user.email, title, message);
}

export async function notifyAgreementPublished(agreementId: string) {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: { sections: { include: { participants: true } } },
  });
  if (!agreement) return;

  const userIds = [
    ...new Set(agreement.sections.flatMap((section) => section.participants.map((item) => item.userId))),
  ];

  for (const userId of userIds) {
    await notifyUser(
      userId,
      "agreement_published",
      "Новое согласование",
      `Вас пригласили согласовать «${agreement.title}».`,
      { agreementId },
    );
  }
}

export async function notifySectionReset(sectionId: string) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { agreement: true, participants: true },
  });
  if (!section) return;

  for (const participant of section.participants) {
    await notifyUser(
      participant.userId,
      "section_updated",
      "Нужно проголосовать повторно",
      `Раздел «${section.name}» в «${section.agreement.title}» изменён, голоса сброшены.`,
      { agreementId: section.agreementId, sectionId },
    );
  }
}
