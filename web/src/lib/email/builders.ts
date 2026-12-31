import { normalizeTimezone } from "../timezone";
import { renderConcordEmail } from "./layout";

const FOOTER_ACCOUNT = "Вы получили это письмо, потому что на ваш адрес зарегистрирован аккаунт в Concord.";
const FOOTER_PARTICIPANT = "Вы получили это письмо, потому что вы участник согласования в Concord.";

export function buildVerifyEmail(input: { recipientName: string; verifyUrl: string }) {
  const subject = "Подтвердите адрес электронной почты";
  const preheader = "Остался один шаг — подтвердите почту, чтобы пользоваться Concord.";
  return {
    subject,
    ...renderConcordEmail({
      subject,
      preheader,
      recipientName: input.recipientName,
      headline: "Подтвердите электронную почту",
      paragraphs: [
        "Спасибо, что создали аккаунт в Concord. Подтвердите адрес электронной почты — так мы сможем безопасно отправлять уведомления о согласованиях и важных изменениях.",
        "Нажмите кнопку ниже, чтобы завершить регистрацию.",
      ],
      metaLines: ["Ссылка действительна 24 часа."],
      primaryAction: { label: "Подтвердить почту", href: input.verifyUrl },
      footerReason: FOOTER_ACCOUNT,
    }),
  };
}

export function buildResendVerifyEmail(input: { recipientName: string; verifyUrl: string }) {
  const subject = "Повторная ссылка для подтверждения почты";
  const preheader = "Запрошена новая ссылка для подтверждения вашего адреса в Concord.";
  return {
    subject,
    ...renderConcordEmail({
      subject,
      preheader,
      recipientName: input.recipientName,
      headline: "Подтверждение электронной почты",
      paragraphs: [
        "Вы запросили повторную отправку ссылки для подтверждения адреса. Когда почта будет подтверждена, вы сможете входить в Concord и участвовать в согласованиях.",
      ],
      metaLines: ["Ссылка действительна 24 часа."],
      primaryAction: { label: "Подтвердить почту", href: input.verifyUrl },
      footerReason: FOOTER_ACCOUNT,
    }),
  };
}

export function buildPasswordResetEmail(input: { recipientName: string; resetUrl: string }) {
  const subject = "Сброс пароля в Concord";
  const preheader = "Запрос на смену пароля. Ссылка действует один час.";
  return {
    subject,
    ...renderConcordEmail({
      subject,
      preheader,
      recipientName: input.recipientName,
      headline: "Сброс пароля",
      paragraphs: [
        "Мы получили запрос на смену пароля для вашего аккаунта. Перейдите по ссылке ниже и задайте новый пароль.",
        "Если вы не запрашивали сброс, просто проигнорируйте это письмо — пароль останется прежним.",
      ],
      metaLines: ["Ссылка для сброса действительна 1 час."],
      primaryAction: { label: "Сменить пароль", href: input.resetUrl },
      footerReason: FOOTER_ACCOUNT,
      securityNote:
        "Никому не пересылайте эту ссылку. Сотрудники Concord никогда не просят пароль или коды из писем.",
    }),
  };
}

function formatDeadline(date: Date, timezone?: string | null): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: normalizeTimezone(timezone),
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function buildAgreementInvitationEmail(input: {
  recipientName: string;
  agreementTitle: string;
  agreementUrl: string;
  authorName?: string | null;
}) {
  const title = input.agreementTitle.trim();
  const subject = `Приглашение согласовать: «${title}»`;
  const preheader = `Вам назначено согласование «${title}». Откройте документ и оставьте решение.`;
  const fromAuthor = input.authorName?.trim()
    ? `Автор согласования: ${input.authorName.trim()}.`
    : undefined;

  return {
    subject,
    ...renderConcordEmail({
      subject,
      preheader,
      recipientName: input.recipientName,
      headline: "Новое согласование",
      paragraphs: [
        `Вас пригласили принять участие в согласовании «${title}».`,
        "В Concord вы можете ознакомиться с материалами, оставить комментарий при отклонении и подтвердить решение электронной подписью.",
        ...(fromAuthor ? [fromAuthor] : []),
      ],
      primaryAction: { label: "Открыть согласование", href: input.agreementUrl },
      footerReason: FOOTER_PARTICIPANT,
    }),
  };
}

export function buildSectionUpdatedEmail(input: {
  recipientName: string;
  agreementTitle: string;
  sectionName: string;
  agreementUrl: string;
}) {
  const subject = `Нужен повторный ответ: раздел «${input.sectionName}» обновлён`;
  const preheader = `В согласовании «${input.agreementTitle}» изменён раздел — требуется новый голос.`;
  return {
    subject,
    ...renderConcordEmail({
      subject,
      preheader,
      recipientName: input.recipientName,
      headline: "Раздел изменён — голос сброшен",
      paragraphs: [
        `В согласовании «${input.agreementTitle}» обновили раздел «${input.sectionName}».`,
        "Ранее оставленные голоса по этому разделу аннулированы. Пожалуйста, ознакомьтесь с актуальной версией и снова выберите «Согласен» или «Не согласен».",
      ],
      primaryAction: { label: "Перейти к согласованию", href: input.agreementUrl },
      footerReason: FOOTER_PARTICIPANT,
    }),
  };
}

export function buildDeadlineReminderEmail(input: {
  recipientName: string;
  agreementTitle: string;
  deadline: Date;
  agreementUrl: string;
  timezone?: string | null;
}) {
  const title = input.agreementTitle.trim();
  const subject = `Напоминание: срок согласования «${title}» скоро истечёт`;
  const preheader = `Дедлайн — ${formatDeadline(input.deadline, input.timezone)}. Успейте оставить решение.`;
  return {
    subject,
    ...renderConcordEmail({
      subject,
      preheader,
      recipientName: input.recipientName,
      headline: "Приближается дедлайн",
      paragraphs: [
        `Напоминаем, что срок согласования «${title}» подходит к концу.`,
        "Если вы ещё не оставили решение по своим разделам, сделайте это до указанного времени — после дедлайна согласование может быть закрыто автоматически.",
      ],
      metaLines: [`Крайний срок: ${formatDeadline(input.deadline, input.timezone)}.`],
      primaryAction: { label: "Открыть согласование", href: input.agreementUrl },
      footerReason: FOOTER_PARTICIPANT,
    }),
  };
}

/** Предпросмотр всех типов писем для генерации артефактов. */
export function allEmailPreviews() {
  const baseUrl = "https://concord.example.com";
  return [
    {
      id: "01-verify-email",
      ...buildVerifyEmail({
        recipientName: "Анна Петрова",
        verifyUrl: `${baseUrl}/verify-email?token=sample-verify-token`,
      }),
    },
    {
      id: "02-resend-verify-email",
      ...buildResendVerifyEmail({
        recipientName: "Анна Петрова",
        verifyUrl: `${baseUrl}/verify-email?token=sample-resend-token`,
      }),
    },
    {
      id: "03-password-reset",
      ...buildPasswordResetEmail({
        recipientName: "Игорь Смирнов",
        resetUrl: `${baseUrl}/reset-password?token=sample-reset-token`,
      }),
    },
    {
      id: "04-agreement-invitation",
      ...buildAgreementInvitationEmail({
        recipientName: "Мария Козлова",
        agreementTitle: "Договор поставки оборудования № 12/2026",
        agreementUrl: `${baseUrl}/agreements/sample-agreement-id`,
        authorName: "Дмитрий Волков",
      }),
    },
    {
      id: "05-section-updated",
      ...buildSectionUpdatedEmail({
        recipientName: "Мария Козлова",
        agreementTitle: "Договор поставки оборудования № 12/2026",
        sectionName: "Коммерческие условия",
        agreementUrl: `${baseUrl}/agreements/sample-agreement-id`,
      }),
    },
    {
      id: "06-deadline-reminder",
      ...buildDeadlineReminderEmail({
        recipientName: "Мария Козлова",
        agreementTitle: "Договор поставки оборудования № 12/2026",
        deadline: new Date("2026-12-21T18:00:00+03:00"),
        agreementUrl: `${baseUrl}/agreements/sample-agreement-id`,
      }),
    },
  ];
}