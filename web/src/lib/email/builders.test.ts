import { describe, expect, it } from "vitest";
import {
  allEmailPreviews,
  buildPasswordResetEmail,
  buildVerifyEmail,
} from "./builders";
import { escapeHtml } from "./layout";

describe("шаблоны писем Concord", () => {
  it("экранирует HTML в названиях согласований", () => {
    const { html } = buildVerifyEmail({
      recipientName: "<script>",
      verifyUrl: "https://example.com/verify",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("содержит кнопку и дублирующую ссылку", () => {
    const { html, text } = buildPasswordResetEmail({
      recipientName: "Тест",
      resetUrl: "https://example.com/reset?token=abc",
    });
    expect(html).toContain("Сменить пароль");
    expect(html).toContain("https://example.com/reset?token=abc");
    expect(html).toContain("#0100ff");
    expect(text).toContain("Сменить пароль");
    expect(text).toContain("действительна 1 час");
    expect(text).not.toMatch(/MVP/i);
  });

  it("генерирует предпросмотры без слова MVP", () => {
    for (const preview of allEmailPreviews()) {
      expect(preview.subject.length).toBeGreaterThan(5);
      expect(preview.html).toContain('role="presentation"');
      expect(preview.html).toMatch(/max-width:600px/);
      expect(preview.html + preview.text).not.toMatch(/MVP/i);
    }
    expect(allEmailPreviews()).toHaveLength(6);
  });

  it("escapeHtml обрабатывает кавычки", () => {
    expect(escapeHtml(`a"b`)).toBe("a&quot;b");
  });
});