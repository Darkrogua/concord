"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BlockView } from "@/components/BlockView";
import { api } from "@/lib/client";

type Agreement = {
  title: string;
  description?: string | null;
  sections: { id: string; name: string; blocks: { id: string; type: string; title?: string | null; content: Record<string, unknown>; files?: { id: string; name: string; size: number }[] }[] }[];
};

export default function SharePage() {
  const { token } = useParams<{ token: string }>();
  const [item, setItem] = useState<Agreement | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: Agreement }>(`/api/agreements/public/${token}`)
      .then((data) => setItem(data.data))
      .catch((err) => setError(err.message));
  }, [token]);

  if (!item) return <div className="page">{error || "Загрузка…"}</div>;

  return (
    <div className="page stack">
      <div className="brand"><span className="logo">C</span>Публичный просмотр</div>
      <h1>{item.title}</h1>
      {item.description ? <p>{item.description}</p> : null}
      {item.sections.map((section) => (
        <section key={section.id} className="card">
          <h2>{section.name}</h2>
          {section.blocks.map((block) => <BlockView key={block.id} block={block} />)}
        </section>
      ))}
    </div>
  );
}
