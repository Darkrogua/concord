"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, initials } from "@/lib/client";
import { IconPlus } from "@/components/Icons";

type User = {
  name: string;
  email: string;
  theme: string;
  signatures: { id: string; name: string; isActive: boolean }[];
};

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [signature, setSignature] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");

  async function load(notifyShell = false) {
    const data = await api<{ user: User }>("/api/auth/me");
    setUser(data.user);
    setName(data.user.name);
    document.documentElement.classList.toggle("dark", data.user.theme === "dark");
    if (notifyShell) window.dispatchEvent(new Event("concord:user-updated"));
  }

  useEffect(() => {
    load().catch(() => {});
  }, []);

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
            <span className="avatar-circle avatar-circle-lg" style={{ width: 52, height: 52, fontSize: 18 }}>
              {initials(user.name)}
            </span>
            <div>
              <strong style={{ fontSize: 18 }}>{user.name}</strong>
              <div className="muted" style={{ fontSize: 14 }}>{user.email}</div>
            </div>
          </div>

          <label className="field" style={{ marginBottom: 4 }}>
            <span>Отображаемое имя</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>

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
        <div className="section-strip-card">
          <div className="section-strip-header">
            <span className="section-strip-title">Подписи и аккаунты</span>
            <span className="muted" style={{ fontSize: 12 }}>Активная подпись используется в согласованиях</span>
          </div>
          <div className="section-strip-body stack-sm">
            {user.signatures.map((item) => (
              <button
                key={item.id}
                type="button"
                className="sheet-option"
                onClick={async () => {
                  if (!item.isActive) {
                    await api(`/api/signatures/${item.id}/activate`, { method: "POST" });
                    await load(true);
                  }
                }}
              >
                <span className="sheet-option-left">
                  <span className="avatar-circle avatar-circle-tint">{initials(item.name)}</span>
                  <span>
                    <div style={{ fontWeight: 700 }}>{item.name}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {item.isActive ? "Активная подпись" : "Нажмите, чтобы переключиться"}
                    </div>
                  </span>
                </span>
                <span className={`radio-dot ${item.isActive ? "checked" : ""}`} />
              </button>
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
