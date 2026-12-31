"use client";

import { useState } from "react";
import { initials } from "@/lib/client";

export function photoUrl(photo?: string | null) {
  return photo ? `/api/photos/${encodeURIComponent(photo)}` : null;
}

type Props = {
  name?: string | null;
  photo?: string | null;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
  alt?: string;
};

/** Avatar: shows the signature photo, falls back to initials when there is no photo or it fails to load. */
export function UserAvatar({ name, photo, className = "avatar-circle", title, style, alt }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = photoUrl(photo);

  if (url && failed !== url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={alt || name || "Аватар"}
        title={title}
        className={`avatar-img ${className}`}
        style={style}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(url)}
      />
    );
  }

  return (
    <span className={className} title={title} style={style}>
      {initials(name)}
    </span>
  );
}
