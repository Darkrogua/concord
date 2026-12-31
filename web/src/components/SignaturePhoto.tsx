"use client";

import { useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";

type Props = {
  name: string;
  photo?: string | null;
  disabled?: boolean;
  large?: boolean;
  onFile: (file: File) => void;
  onDelete: () => void;
};

export function SignaturePhoto({ name, photo, disabled, large, onFile, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className={large ? "signature-photo signature-photo-large" : "signature-photo"}
      onClick={(e) => e.stopPropagation()}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        tabIndex={-1}
        aria-label={"Файл фото подписи «" + name + "»"}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        ref={button}
        type="button"
        className="signature-photo-button"
        aria-label={(photo ? "Изменить фото подписи «" : "Загрузить фото подписи «") + name + "»"}
        aria-expanded={photo ? open : undefined}
        disabled={disabled}
        onClick={() => (photo ? setOpen((v) => !v) : input.current?.click())}
      >
        <UserAvatar
          name={name}
          photo={photo}
          className="avatar-circle avatar-circle-tint"
          style={{ width: large ? 52 : 44, height: large ? 52 : 44, fontSize: large ? 18 : 15 }}
        />
        <span className="signature-photo-camera" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </span>
      </button>
      {open && photo ? (
        <div className="signature-photo-menu" role="group" aria-label={"Фото подписи «" + name + "»"}>
          <button
            type="button"
            className="popover-item"
            onClick={() => {
              setOpen(false);
              input.current?.click();
            }}
          >
            Заменить
          </button>
          <button
            type="button"
            className="popover-item signature-photo-delete"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            Удалить
          </button>
        </div>
      ) : null}
    </div>
  );
}
