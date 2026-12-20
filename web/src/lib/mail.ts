import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";
import { prisma } from "./prisma";

export function isSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  return Boolean(host && user && pass);
}

export function isMailPreviewEnabled(): boolean {
  return process.env.MAIL_PREVIEW === "true";
}

/** Публичный /mailbox только для локальной разработки без боевого SMTP. */
export function isPublicMailboxAllowed(): boolean {
  if (isMailPreviewEnabled()) return true;
  if (isSmtpConfigured()) return false;
  return true;
}

function smtpPort(): number {
  const raw = process.env.SMTP_PORT?.trim();
  if (raw) return Number(raw);
  if (process.env.SMTP_SECURE === "true" || process.env.SMTP_SECURE === "1") return 465;
  return 587;
}

function smtpSecure(port: number): boolean {
  if (process.env.SMTP_SECURE === "true" || process.env.SMTP_SECURE === "1") return true;
  if (process.env.SMTP_SECURE === "false" || process.env.SMTP_SECURE === "0") return false;
  return port === 465;
}

function createSmtpTransport() {
  const host = process.env.SMTP_HOST!.trim();
  const port = smtpPort();
  const secure = smtpSecure(port);

  const options: SMTPTransport.Options = {
    host,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASS!,
    },
  };

  if (!secure && port === 587) {
    options.requireTLS = true;
  }

  return nodemailer.createTransport(options);
}

export async function sendMail(to: string, subject: string, text: string, html?: string) {
  const bodyHtml = html || `<p>${text.replace(/\n/g, "<br/>")}</p>`;

  if (isMailPreviewEnabled() || !isSmtpConfigured()) {
    try {
      await prisma.mailMessage.create({
        data: { to, subject, text, html: bodyHtml },
      });
    } catch (error) {
      console.error("mail.store_failed", error);
    }
  }

  if (!isSmtpConfigured()) {
    return;
  }

  const from = process.env.SMTP_FROM || `Concord <${process.env.SMTP_USER!.trim()}>`;
  await createSmtpTransport().sendMail({
    from,
    to,
    subject,
    text,
    html: bodyHtml,
  });
}

export function appUrl(path: string) {
  return `${process.env.APP_URL || "http://localhost:3000"}${path}`;
}