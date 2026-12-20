"use client";

import { marked } from "marked";

type FileItem = { id: string; name: string; size: number };
type Block = {
  id: string;
  type: string;
  title?: string | null;
  content: Record<string, unknown>;
  files?: FileItem[];
};

export function BlockView({ block }: { block: Block }) {
  const content = block.content || {};
  return (
    <article className="block">
      {block.title ? <h3 style={{ margin: "0 0 8px" }}>{block.title}</h3> : null}
      {block.type === "text" ? (
        <div dangerouslySetInnerHTML={{ __html: marked.parse(String(content.body || ""), { async: false }) as string }} />
      ) : null}
      {block.type === "code" ? <pre className="code">{String(content.body || "")}</pre> : null}
      {block.type === "links" ? (
        <div className="stack">
          {((content.links as { title?: string; url?: string }[]) || []).map((link, index) => (
            <a key={index} href={link.url} target="_blank" rel="noreferrer" className="card">
              <strong>{link.title || link.url}</strong>
              <div className="muted">{link.url}</div>
            </a>
          ))}
        </div>
      ) : null}
      {block.type === "gallery" ? (
        <div className="gallery">
          {((content.items as { url?: string; caption?: string }[]) || []).map((item, index) => (
            <figure key={index} style={{ margin: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt={item.caption || "Изображение"} />
              {item.caption ? <figcaption className="muted">{item.caption}</figcaption> : null}
            </figure>
          ))}
          {(block.files || []).map((file) => (
            <figure key={file.id} style={{ margin: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${file.id}`} alt={file.name} />
              <figcaption className="muted">{file.name}</figcaption>
            </figure>
          ))}
        </div>
      ) : null}
      {block.type === "files" ? (
        <div className="stack">
          {(block.files || []).map((file) => (
            <a key={file.id} href={`/api/files/${file.id}`} className="card">
              {file.name}
            </a>
          ))}
        </div>
      ) : null}
    </article>
  );
}
