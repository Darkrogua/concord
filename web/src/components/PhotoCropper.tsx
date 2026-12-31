"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const ACCEPT = "image/jpeg,image/png,image/webp";
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Props = {
  initialFile: File;
  currentPhoto?: string | null;
  uploading?: boolean;
  onSave: (blob: Blob) => Promise<void> | void;
  onCancel: () => void;
};

export function PhotoCropper({ initialFile, currentPhoto, uploading, onSave, onCancel }: Props) {
  const [src, setSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    return () => {
      if (src) URL.revokeObjectURL(src);
    };
  }, [src]);

  useEffect(() => {
    const url = URL.createObjectURL(initialFile);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [initialFile]);

  function pickFile(file: File) {
    setError("");
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Доступны только JPEG, PNG или WebP");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError("Файл слишком большой — максимум 15 МБ");
      return;
    }
    if (src) URL.revokeObjectURL(src);
    setSrc(URL.createObjectURL(file));
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
  }

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!src) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  }, [offset, src]);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const img = imgRef.current;
    if (!img) return;
    const stage = e.currentTarget;
    const size = stage.clientWidth;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight) * zoom;
    const maxX = Math.max(0, (img.naturalWidth * baseScale - size) / 2);
    const maxY = Math.max(0, (img.naturalHeight * baseScale - size) / 2);
    setOffset({
      x: clamp(drag.ox + dx, -maxX, maxX),
      y: clamp(drag.oy + dy, -maxY, maxY),
    });
  }, [zoom]);

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  async function handleSave() {
    const img = imgRef.current;
    if (!img || !img.complete) return;
    setBusy(true);
    try {
      const SIZE = 256;
      const canvas = document.createElement("canvas");
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      const stage = img.parentElement as HTMLElement;
      const stageSize = stage.clientWidth || 1;
      const baseScale = Math.max(stageSize / img.naturalWidth, stageSize / img.naturalHeight) * zoom;
      const drawW = img.naturalWidth * baseScale;
      const drawH = img.naturalHeight * baseScale;
      const scale = SIZE / stageSize;
      const drawX = (stageSize - drawW) / 2 + offset.x;
      const drawY = (stageSize - drawH) / 2 + offset.y;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.drawImage(img, drawX * scale, drawY * scale, drawW * scale, drawH * scale);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", 0.92),
      );
      await onSave(blob);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Не удалось подготовить изображение");
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || Boolean(uploading);

  return (
    <div className="photo-crop-overlay" role="dialog" aria-modal="true" aria-label="Выбор и обрезка фото">
      <div className="photo-crop-panel">
        <div className="spread" style={{ marginBottom: 12 }}>
          <strong style={{ fontSize: 17 }}>Фото подписи</strong>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Закрыть">×</button>
        </div>

        <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>
          Перетащите фото внутри квадрата и подберите масштаб.
        </p>

        {!src ? (
          <label className="photo-crop-pick">
            <input
              type="file"
              accept={ACCEPT}
              className="photo-crop-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) pickFile(file);
              }}
            />
            <span className="btn btn-primary btn-sm">Выбрать файл</span>
            {currentPhoto ? (
              <span className="muted" style={{ fontSize: 12 }}>Текущее фото будет заменено</span>
            ) : null}
          </label>
        ) : (
          <>
            <div
              className="photo-crop-stage"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={src}
                alt="Предпросмотр"
                draggable={false}
                style={{ transform: "translate(" + offset.x + "px, " + offset.y + "px) scale(" + zoom + ")" }}
              />
              <span className="photo-crop-mask" aria-hidden="true" />
            </div>

            <label className="photo-crop-zoom">
              <span className="muted" style={{ fontSize: 13 }}>Масштаб</span>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => {
                const next = Number(e.target.value);
                const img = imgRef.current;
                const size = img?.parentElement?.clientWidth || 1;
                setZoom(next);
                if (img && img.naturalWidth && img.naturalHeight) {
                  const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight) * next;
                  const maxX = Math.max(0, (img.naturalWidth * scale - size) / 2);
                  const maxY = Math.max(0, (img.naturalHeight * scale - size) / 2);
                  setOffset((o) => ({
                    x: clamp((o.x * next) / zoom, -maxX, maxX),
                    y: clamp((o.y * next) / zoom, -maxY, maxY),
                  }));
                }
              }}
              />
            </label>

            <div className="photo-crop-actions">
              <label className="btn btn-outline btn-sm">
                <input
                  type="file"
                  accept={ACCEPT}
                  className="photo-crop-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) pickFile(file);
                  }}
                />
                Другое фото
              </label>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={disabled}
                onClick={handleSave}
              >
                {disabled ? "Сохраняем…" : "Сохранить фото"}
              </button>
            </div>
          </>
        )}

        {error ? <p className="error" style={{ marginTop: 10 }}>{error}</p> : null}

        <div className="row" style={{ justifyContent: "flex-end", marginTop: 10 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel} disabled={disabled}>
            Отмена
          </button>
        </div>
      </div>
    </div>
  );
}
