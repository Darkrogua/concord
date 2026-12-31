import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { allEmailPreviews } from "../src/lib/email/builders";

const outDir = process.env.EMAIL_PREVIEW_DIR || "/opt/cursor/artifacts/email-previews";

mkdirSync(outDir, { recursive: true });
const index: { id: string; subject: string; html: string; text: string }[] = [];

for (const preview of allEmailPreviews()) {
  const htmlPath = join(outDir, `${preview.id}.html`);
  const textPath = join(outDir, `${preview.id}.txt`);
  writeFileSync(htmlPath, preview.html, "utf8");
  writeFileSync(textPath, preview.text, "utf8");
  index.push({ id: preview.id, subject: preview.subject, html: htmlPath, text: textPath });
}

writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 2), "utf8");
console.log(`Wrote ${index.length} email previews to ${outDir}`);