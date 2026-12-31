import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { sendMail, appUrl } from "./mail";
import {
  buildAgreementInvitationEmail,
  buildDeadlineReminderEmail,
  buildSectionUpdatedEmail,
} from "./email/builders";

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

  const agreementId = typeof data?.agreementId === "string" ? data.agreementId : undefined;
  if (type === "deadline_reminder" && agreementId) {
    const agreement = await prisma.agreement.findUnique({ where: { id: agreementId } });
    if (agreement) {
      const email = buildDeadlineReminderEmail({
        recipientName: user.name,
        agreementTitle: agreement.title,
        deadline: agreement.deadline,
        timezone: user.timezone,
        agreementUrl: appUrl(`/agreements/${agreement.id}`),
      });
      await sendMail(user.email, email.subject, email.text, email.html);
      return;
    }
  }

  await sendMail(user.email, title, message);
}

export async function notifyAgreementPublished(agreementId: string) {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: {
      author: true,
      sections: { include: { participants: true } },
    },
  });
  if (!agreement) return;

  const userIds = [
    ...new Set(agreement.sections.flatMap((section) => section.participants.map((item) => item.userId))),
  ];

  for (const userId of userIds) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) continue;

    await prisma.notification.create({
      data: {
        userId,
        type: "agreement_published",
        title: "Новое согласование",
        message: `Вас пригласили согласовать «${agreement.title}».`,
        data: { agreementId } as Prisma.InputJsonValue,
      },
    });

    const email = buildAgreementInvitationEmail({
      recipientName: user.name,
      agreementTitle: agreement.title,
      agreementUrl: appUrl(`/agreements/${agreement.id}`),
      authorName: agreement.author.name,
    });
    await sendMail(user.email, email.subject, email.text, email.html);
  }
}

export async function notifySectionReset(sectionId: string) {
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    include: { agreement: true, participants: true },
  });
  if (!section) return;

  for (const participant of section.participants) {
    const user = await prisma.user.findUnique({ where: { id: participant.userId } });
    if (!user) continue;

    await prisma.notification.create({
      data: {
        userId: participant.userId,
        type: "section_updated",
        title: "Нужно проголосовать повторно",
        message: `Раздел «${section.name}» в «${section.agreement.title}» изменён, голоса сброшены.`,
        data: { agreementId: section.agreementId, sectionId } as Prisma.InputJsonValue,
      },
    });

    const email = buildSectionUpdatedEmail({
      recipientName: user.name,
      agreementTitle: section.agreement.title,
      sectionName: section.name,
      agreementUrl: appUrl(`/agreements/${section.agreementId}`),
    });
    await sendMail(user.email, email.subject, email.text, email.html);
  }
}