export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type ConcordEmailOptions = {
  subject: string;
  preheader: string;
  recipientName?: string | null;
  headline: string;
  paragraphs: string[];
  primaryAction?: { label: string; href: string };
  plainLinkLabel?: string;
  metaLines?: string[];
  footerReason: string;
  securityNote?: string;
};

const BRAND = "Concord";
const PRIMARY = "#2563eb";
const BG = "#f6f8fb";
const SURFACE = "#ffffff";
const TEXT = "#1f2937";
const SECONDARY = "#667085";
const BORDER = "#e6eaf0";

function greeting(name?: string | null): string {
  const trimmed = name?.trim();
  if (trimmed) return `Здравствуйте, ${trimmed}!`;
  return "Здравствуйте!";
}

function paragraphHtml(text: string): string {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${TEXT};">${text}</p>`;
}

export function renderConcordEmail(options: ConcordEmailOptions): { html: string; text: string } {
  const action = options.primaryAction;
  const plainLinkHref = action?.href ?? "";

  const bodyParagraphsHtml = options.paragraphs.map((p) => paragraphHtml(escapeHtml(p))).join("");
  const metaHtml = (options.metaLines ?? [])
    .map(
      (line) =>
        `<p style="margin:0 0 8px;font-size:14px;line-height:20px;color:${SECONDARY};">${escapeHtml(line)}</p>`,
    )
    .join("");

  const buttonBlock = action
    ? `
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;">
        <tr>
          <td style="border-radius:12px;background:${PRIMARY};">
            <a href="${escapeHtml(action.href)}" target="_blank" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:12px;background:${PRIMARY};">${escapeHtml(action.label)}</a>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 6px;font-size:13px;line-height:20px;color:${SECONDARY};">Если кнопка не открывается, скопируйте ссылку в браузер:</p>
      <p style="margin:0 0 20px;font-size:13px;line-height:20px;word-break:break-all;"><a href="${escapeHtml(plainLinkHref)}" style="color:${PRIMARY};text-decoration:underline;">${escapeHtml(plainLinkHref)}</a></p>`
    : "";

  const securityHtml = options.securityNote
    ? `<p style="margin:16px 0 0;padding:12px 14px;background:#fff4e5;border-radius:12px;font-size:13px;line-height:20px;color:${TEXT};">${escapeHtml(options.securityNote)}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(options.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${BG};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${BG};padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;">
          <tr>
            <td style="padding:0 0 16px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="40" height="40" align="center" valign="middle" style="width:40px;height:40px;border-radius:10px;background:${PRIMARY};color:#ffffff;font-weight:700;font-size:16px;line-height:40px;">C</td>
                  <td style="padding-left:12px;font-size:18px;font-weight:700;color:${TEXT};letter-spacing:-0.02em;">${BRAND}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:${SURFACE};border:1px solid ${BORDER};border-radius:16px;padding:28px 24px;box-shadow:0 2px 12px rgba(31,41,55,0.06);">
              <p style="margin:0 0 8px;font-size:15px;line-height:22px;color:${SECONDARY};">${escapeHtml(greeting(options.recipientName))}</p>
              <h1 style="margin:0 0 16px;font-size:22px;line-height:28px;font-weight:700;color:${TEXT};">${escapeHtml(options.headline)}</h1>
              ${bodyParagraphsHtml}
              ${metaHtml}
              ${buttonBlock}
              ${securityHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 8px 8px;">
              <p style="margin:0 0 8px;font-size:12px;line-height:18px;color:${SECONDARY};text-align:center;">${escapeHtml(options.footerReason)}</p>
              <p style="margin:0;font-size:12px;line-height:18px;color:${SECONDARY};text-align:center;">© ${new Date().getFullYear()} ${BRAND} — согласование документов и решений</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    greeting(options.recipientName),
    "",
    options.headline,
    "",
    ...options.paragraphs,
    "",
    ...(options.metaLines ?? []),
    "",
  ];

  if (action) {
    textParts.push(`${options.plainLinkLabel ?? action.label}: ${action.href}`, "");
  }

  if (options.securityNote) {
    textParts.push(options.securityNote, "");
  }

  textParts.push("—", options.footerReason);

  return { html, text: textParts.join("\n").replace(/\n{3,}/g, "\n\n").trim() };
}