import { prisma } from "./prisma";
import { notifyAgreementPublished, notifyUser } from "./notify";
import { expireIfNeeded } from "./agreements";

let started = false;

export async function runScheduledJobs() {
  const due = await prisma.agreement.findMany({
    where: {
      status: "draft",
      deletedAt: null,
      publishDate: { lte: new Date() },
      sections: { some: {} },
    },
  });

  for (const agreement of due) {
    if (!agreement.publishDate) continue;
    await prisma.agreement.update({
      where: { id: agreement.id },
      data: { status: "awaiting" },
    });
    await notifyAgreementPublished(agreement.id);
  }

  const awaiting = await prisma.agreement.findMany({
    where: { status: "awaiting", deletedAt: null },
    include: { sections: { include: { participants: true, votes: true } } },
  });

  for (const agreement of awaiting) {
    await expireIfNeeded(agreement.id);
    const hoursLeft = (agreement.deadline.getTime() - Date.now()) / 36e5;
    if (hoursLeft > 0 && hoursLeft <= 24) {
      const reminders = await prisma.notification.findMany({
        where: { type: "deadline_reminder" },
      });
      const already = reminders.find((item) => {
        const data = item.data as { agreementId?: string } | null;
        return data?.agreementId === agreement.id;
      });
      if (!already) {
        const userIds = [
          ...new Set(agreement.sections.flatMap((section) => section.participants.map((item) => item.userId))),
        ];
        for (const userId of userIds) {
          await notifyUser(
            userId,
            "deadline_reminder",
            "Приближается дедлайн",
            `Срок согласования «${agreement.title}» скоро истечёт.`,
            { agreementId: agreement.id },
          );
        }
      }
    }
  }

  await prisma.agreement.updateMany({
    where: {
      status: { in: ["completed", "expired"] },
      completedAt: { lte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      deletedAt: null,
    },
    data: { status: "archived" },
  });
}

export function startScheduler() {
  if (started) return;
  started = true;
  const tick = () => {
    runScheduledJobs().catch((error) => console.error("scheduler", error));
  };
  tick();
  setInterval(tick, 60_000);
}
