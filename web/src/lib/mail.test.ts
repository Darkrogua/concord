import { afterEach, describe, expect, it } from "vitest";
import {
  isMailPreviewEnabled,
  isPublicMailboxAllowed,
  isSmtpConfigured,
} from "./mail";

const env = process.env;

afterEach(() => {
  process.env = { ...env };
});

describe("настройки почты", () => {
  it("считает SMTP настроенным при host, user и pass", () => {
    process.env.SMTP_HOST = "smtp.mail.ru";
    process.env.SMTP_USER = "user@bk.ru";
    process.env.SMTP_PASS = "secret";
    expect(isSmtpConfigured()).toBe(true);
  });

  it("закрывает публичный ящик при боевом SMTP без preview", () => {
    process.env.SMTP_HOST = "smtp.mail.ru";
    process.env.SMTP_USER = "user@bk.ru";
    process.env.SMTP_PASS = "secret";
    process.env.MAIL_PREVIEW = "false";
    expect(isPublicMailboxAllowed()).toBe(false);
  });

  it("оставляет ящик открытым в режиме preview", () => {
    process.env.SMTP_HOST = "smtp.mail.ru";
    process.env.SMTP_USER = "user@bk.ru";
    process.env.SMTP_PASS = "secret";
    process.env.MAIL_PREVIEW = "true";
    expect(isMailPreviewEnabled()).toBe(true);
    expect(isPublicMailboxAllowed()).toBe(true);
  });
});