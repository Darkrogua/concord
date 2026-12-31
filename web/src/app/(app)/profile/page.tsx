"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { TimezoneSetting } from "@/components/TimezoneSetting";
import { normalizeTimezone, setUserTimezone } from "@/lib/timezone";
import { IconPlus } from "@/components/Icons";
import { PhotoCropper } from "@/components/PhotoCropper";
import { SignaturePhoto } from "@/components/SignaturePhoto";

type User = {
  name: string;
  email: string;
  theme: string;
  timezone?: string;
  signatures: { id: string; name: string; photo?: string | null; isActive: boolean }[];
};

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [signature, setSignature] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [timezoneSaving, setTimezoneSaving] = useState(false);
  const [timezoneError, setTimezoneError] = useState("");
  const [photoFor, setPhotoFor] = useState<{ id: string; name: string; photo?: string | null; file: File } | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null);

  async function savePhoto(id: string, blob: Blob) {
    setPhotoUploading(true);
    setPhotoError("");
    try {
      const form = new FormData();
      form.append("file", blob, "avatar.jpg");
      await api(`/api/signatures/${id}/photo`, { method: "POST", body: form });
      setPhotoFor(null);
      await load(true);
      setNotice("Фото подписи обновлено");
      setTimeout(() => setNotice(""), 2000);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Не удалось загрузить фото");
      throw err;
    } finally {
      setPhotoUploading(false);
    }
  }

  async function removePhoto(id: string) {
    setPhotoBusyId(id);
    setPhotoError("");
    try {
      await api(`/api/signatures/${id}/photo`, { method: "DELETE" });
      await load(true);
      setNotice("Фото удалено");
      setTimeout(() => setNotice(""), 2000);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Не удалось удалить фото");
    } finally {
      setPhotoBusyId(null);
    }
  }

  async function load(notifyShell = false) {
    const data = await api<{ user: User }>("/api/auth/me");
    setUserTimezone(data.user.timezone);
    setUser(data.user);
    setName(data.user.name);
    document.documentElement.classList.toggle("dark", data.user.theme === "dark");
    if (notifyShell) window.dispatchEvent(new Event("concord:user-updated"));
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

  function renderSignaturePhoto(item: User["signatures"][number], large = false) {
    return (
      <SignaturePhoto
        key={item.id}
        large={large}
        name={item.name}
        photo={item.photo}
        disabled={photoBusyId === item.id}
        onFile={(file) => {
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setPhotoError("Доступны только JPEG, PNG или WebP");
            return;
          }
          if (file.size > 15 * 1024 * 1024) {
            setPhotoError("Файл слишком большой — максимум 15 МБ");
            return;
          }
          setPhotoError("");
          setPhotoFor({ id: item.id, name: item.name, photo: item.photo, file });
        }}
        onDelete={() => removePhoto(item.id)}
      />
    );
  }

  if (!user) return <div className="page muted">Загрузка профиля…</div>;

  return (
    <div>
      <header className="header">
        <div className="header-inner">
          <h1 className="header-title">Профиль</h1>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={async () => {
              await api("/api/auth/logout", { method: "POST" });
              router.push("/login");
            }}
          >
            Выйти
          </button>
        </div>
      </header>

      <div className="page stack">
        {notice ? <div className="success-box">{notice}</div> : null}

        {/* User info card */}
        <div className="card stack">
          <div className="row" style={{ gap: 14 }}>
            {user.signatures.length > 0 ? renderSignaturePhoto(user.signatures.find((s) => s.isActive) ?? user.signatures[0], true) : null}
            <div>
              <strong style={{ fontSize: 18 }}>{user.name}</strong>
              <div className="muted" style={{ fontSize: 14 }}>{user.email}</div>
            </div>
          </div>

          <label className="field" style={{ marginBottom: 4 }}>
            <span>Отображаемое имя</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>

          <div>
            <TimezoneSetting
              value={normalizeTimezone(user.timezone)}
              disabled={timezoneSaving}
              onChange={async (timezone) => {
                if (timezoneSaving) return;
                setTimezoneSaving(true);
                setTimezoneError("");
                try {
                  await api("/api/user", { method: "PUT", body: JSON.stringify({ timezone }) });
                  setUserTimezone(timezone);
                  setUser((current) => current ? { ...current, timezone } : current);
                  window.dispatchEvent(new Event("concord:user-updated"));
                  setNotice("Часовой пояс сохранён");
                  setTimeout(() => setNotice(""), 2000);
                } catch (err) {
                  setTimezoneError(err instanceof Error ? err.message : "Не удалось сохранить часовой пояс");
                } finally {
                  setTimezoneSaving(false);
                }
              }}
            />
            {timezoneError ? <p className="error" role="alert">{timezoneError}</p> : null}
          </div>

          <div className="spread" style={{ padding: "10px 0", borderTop: "1px solid var(--concord-border)" }}>
            <div>
              <strong style={{ fontSize: 14 }}>Тёмная тема</strong>
              <div className="muted" style={{ fontSize: 12 }}>Переключает дневное и ночное оформление</div>
            </div>
            <input
              type="checkbox"
              checked={user.theme === "dark"}
              onChange={async (e) => {
                const theme = e.target.checked ? "dark" : "light";
                await api("/api/user", { method: "PUT", body: JSON.stringify({ name, theme }) });
                await load(true);
              }}
              style={{ width: 20, height: 20, accentColor: "var(--concord-primary)", cursor: "pointer" }}
            />
          </div>

          <div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                await api("/api/user", { method: "PUT", body: JSON.stringify({ name, theme: user.theme }) });
                await load(true);
                setNotice("Профиль обновлён");
                setTimeout(() => setNotice(""), 2000);
              }}
            >
              Сохранить изменения
            </button>
          </div>
        </div>

        {/* Multi-signature card (Figma Account Switcher) */}
        <div className="section-strip-card signature-section">
          <div className="section-strip-header">
            <span className="section-strip-title">Подписи и аккаунты</span>
            <span className="muted" style={{ fontSize: 12 }}>Активная подпись используется в согласованиях</span>
          </div>
          <div className="section-strip-body stack-sm">
            {photoError ? <p className="error">{photoError}</p> : null}
            {user.signatures.map((item) => (
              <div key={item.id} className="sheet-option signature-profile-row" style={{ cursor: "default", alignItems: "stretch" }}>
                {renderSignaturePhoto(item)}
                <button
                  type="button"
                  onClick={async () => {
                    if (!item.isActive) {
                      await api(`/api/signatures/${item.id}/activate`, { method: "POST" });
                      await load(true);
                    }
                  }}
                  style={{ background: "none", border: 0, padding: 0, cursor: "pointer", flex: 1, textAlign: "left" }}
                >
                  <span className="sheet-option-left">
                    <span className="sig-photo-row">
                      <span>
                        <div style={{ fontWeight: 700 }}>{item.name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {item.isActive ? "Активная подпись" : "Нажмите, чтобы переключиться"}
                        </div>
                      </span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={item.isActive}
                  aria-label={"Сделать активной подпись «" + item.name + "»"}
                  onClick={async () => {
                    if (!item.isActive) {
                      await api("/api/signatures/" + item.id + "/activate", { method: "POST" });
                      await load(true);
                    }
                  }}
                  style={{ background: "none", border: 0, padding: 4, cursor: "pointer", display: "flex", alignItems: "center" }}
                >
                <span className={`radio-dot ${item.isActive ? "checked" : ""}`} />
                </button>
              </div>
            ))}

            <div className="row" style={{ marginTop: 10 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Название новой подписи (например: Директор ООО)"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!signature.trim()}
                onClick={async () => {
                  await api("/api/signatures", { method: "POST", body: JSON.stringify({ name: signature }) });
                  setSignature("");
                  await load(true);
                }}
              >
                <IconPlus size={15} /> Добавить
              </button>
            </div>
          </div>
        </div>

        {photoFor ? (
          <PhotoCropper
            initialFile={photoFor.file}
            currentPhoto={photoFor.photo}
            uploading={photoUploading}
            onSave={(blob) => savePhoto(photoFor.id, blob)}
            onCancel={() => setPhotoFor(null)}
          />
        ) : null}

        {/* Danger zone */}
        <div className="card stack-sm" style={{ borderColor: "rgba(220, 38, 38, 0.25)" }}>
          <strong style={{ color: "var(--concord-red)", fontSize: 15 }}>Удаление аккаунта</strong>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Действие необратимо. Введите текущий пароль для подтверждения.
          </p>
          <div className="row">
            <input
              className="input"
              style={{ flex: 1 }}
              type="password"
              placeholder="Текущий пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={!password}
              onClick={async () => {
                await api("/api/user", { method: "DELETE", body: JSON.stringify({ password }) });
                router.push("/");
              }}
            >
              Удалить аккаунт
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
