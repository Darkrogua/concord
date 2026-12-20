import nodemailer from "nodemailer";
import { prisma } from "./prisma";

function transporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "localhost",
    port: Number(process.env.SMTP_PORT || 1025),
    secure: false,
  });
}

export async function sendMail(to: string, subject: string, text: string, html?: string) {
  const bodyHtml = html || `<p>${text.replace(/\n/g, "<br/>")}</p>`;
  try {
    await prisma.mailMessage.create({
      data: { to, subject, text, html: bodyHtml },
    });
  } catch (error) {
    console.error("mail.store_failed", error);
  }

  if (!process.env.SMTP_HOST) return;

  try {
    await transporter().sendMail({
      from: process.env.SMTP_FROM || "Concord <noreply@concord.local>",
      to,
      subject,
      text,
      html: bodyHtml,
    });
  } catch (error) {
    console.error("mail.send_failed", error);
    console.info("mail.fallback", { to, subject, text });
  }
}

export function appUrl(path: string) {
  return `${process.env.APP_URL || "http://localhost:3000"}${path}`;
}
