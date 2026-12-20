"use client";

import { marked } from "marked";
import { IconFile } from "@/components/Icons";

type Block = {
  id: string;
  type: string;
  title?: string | null;
  content: Record<string, unknown>;
  files?: { id: string; name: string; size: number }[];
};

const TYPE_LABELS: Record<string, string> = {
  text: "Текст",
  links: "Ссылки",
  files: "Файлы",
  gallery: "Галерея",
  code: "Код",
};

export function BlockView({ block }: { block: Block }) {
  const headerLabel = TYPE_LABELS[block.type] || block.type;

  return (
    <div className="section-strip-card">
      <div className="section-strip-header">
        <span className="section-strip-title">{headerLabel}</span>
        {block.title ? (
          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--concord-text)" }}>{block.title}</span>
        ) : null}
      </div>

      <div className="section-strip-body">
        {block.type === "text" ? (
          <div
            className="markdown-body"
            dangerouslySetInnerHTML={{
              __html: marked.parse(String(block.content.markdown || ""), { async: false }) as string,
            }}
          />
        ) : null}

        {block.type === "links" ? (
          <div className="stack-sm">
            {((block.content.links as { title?: string; url: string }[]) || []).map((link, index) => (
              <a
                key={index}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="spread"
                style={{
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "var(--concord-bg)",
                  border: "1px solid var(--concord-border)",
                  color: "var(--concord-primary)",
                  fontWeight: 600,
                  fontSize: 14,
                }}
              >
                <span>{link.title || link.url}</span>
                <span className="muted" style={{ fontSize: 12 }}>↗</span>
              </a>
            ))}
          </div>
        ) : null}

        {block.type === "files" ? (
          <div className="file-grid">
            {(block.files || []).map((file) => (
              <a key={file.id} href={`/api/files/${file.id}`} className="file-tile">
                <IconFile size={24} />
                <span style={{ wordBreak: "break-word" }}>{file.name}</span>
                <span className="muted" style={{ fontSize: 11 }}>{Math.max(1, Math.round(file.size / 1024))} КБ</span>
              </a>
            ))}
            {(!block.files || block.files.length === 0) ? (
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>Файлы не прикреплены</p>
            ) : null}
          </div>
        ) : null}

        {block.type === "gallery" ? (
          <div className="gallery">
            {((block.content.items as { url: string; caption?: string }[]) || []).map((item, index) => (
              <figure key={index} style={{ margin: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt={item.caption || ""} />
                {item.caption ? (
                  <figcaption className="muted" style={{ fontSize: 12, marginTop: 4 }}>{item.caption}</figcaption>
                ) : null}
              </figure>
            ))}
            {(block.files || []).map((file) => (
              <figure key={file.id} style={{ margin: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/files/${file.id}`} alt={file.name} />
                <figcaption className="muted" style={{ fontSize: 12, marginTop: 4 }}>{file.name}</figcaption>
              </figure>
            ))}
          </div>
        ) : null}

        {block.type === "code" ? (
          <pre className="code">
            <code>{String(block.content.code || "")}</code>
          </pre>
        ) : null}
      </div>
    </div>
  );
}
