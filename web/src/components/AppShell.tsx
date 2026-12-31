"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { setUserTimezone } from "@/lib/timezone";
import { UserAvatar } from "@/components/UserAvatar";
import {
  ConcordLogo,
  IconBell,
  IconChevronDown,
  IconHome,
  IconPlus,
  IconSettings,
} from "@/components/Icons";

type Signature = { id: string; name: string; photo?: string | null; isActive: boolean };
type User = {
  id: string;
  name: string;
  email: string;
  theme: string;
  timezone?: string;
  activeSignature?: { id: string; name: string; photo?: string | null } | null;
  signatures?: Signature[];
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideMobileNav = pathname === "/agreements/new" || /^\/agreements\/[^/]+\/edit\/?$/.test(pathname);
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  const [incomingCount, setIncomingCount] = useState(0);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [createType, setCreateType] = useState<"agreement" | "vote">("agreement");
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [switchingSig, setSwitchingSig] = useState(false);

  async function loadShell() {
    const data = await api<{ user: User | null }>("/api/auth/me");
    if (!data.user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }
    setUserTimezone(data.user.timezone);
    setUser(data.user);
    document.documentElement.classList.toggle("dark", data.user.theme === "dark");
  }

  useEffect(() => {
    loadShell().catch(() => router.replace("/login"));
    api<{ unread: number }>("/api/notifications")
      .then((data) => setUnread(data.unread || 0))
      .catch(() => setUnread(0));
    api<{ data: unknown[] }>("/api/agreements?group=incoming")
      .then((data) => setIncomingCount(data.data?.length || 0))
      .catch(() => setIncomingCount(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const refreshUser = () => {
      loadShell().catch(() => router.replace("/login"));
    };
    window.addEventListener("concord:user-updated", refreshUser);
    return () => window.removeEventListener("concord:user-updated", refreshUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  async function activateSignature(sigId: string) {
    setSwitchingSig(true);
    try {
      await api(`/api/signatures/${sigId}/activate`, { method: "POST" });
      await loadShell();
      setAccountSheetOpen(false);
      router.refresh();
    } finally {
      setSwitchingSig(false);
    }
  }

  if (!user) {
    return (
      <div className="page" style={{ paddingTop: 48, textAlign: "center" }}>
        <p className="muted">Загрузка Concord…</p>
      </div>
    );
  }

  const activeName = user.activeSignature?.name || user.name;
  const activePhoto = user.activeSignature?.photo ?? null;
  const signatures = user.signatures || [];

  return (
    <div className={"app-shell" + (hideMobileNav ? " app-shell-editor" : "")}>
      <nav className="bottom-nav" aria-label="Основная навигация">
        <div className="nav-brand-desktop">
          <Link href="/agreements" className="brand">
            <ConcordLogo size={32} />
            <span>Concord</span>
          </Link>
        </div>

        <Link
          href="/agreements"
          className={`bottom-nav-item ${pathname.startsWith("/agreements") && pathname !== "/agreements/new" ? "active" : ""}`}
        >
          <span className="nav-icon-wrap">
            <IconHome size={22} />
            {incomingCount > 0 ? <span className="nav-badge">{incomingCount > 99 ? "99+" : incomingCount}</span> : null}
          </span>
          <span>Главная</span>
        </Link>

        <Link
          href="/settings"
          className={`bottom-nav-item ${pathname.startsWith("/settings") || pathname.startsWith("/groups") ? "active" : ""}`}
        >
          <span className="nav-icon-wrap">
            <IconSettings size={22} />
          </span>
          <span>Настройки</span>
        </Link>

        <button
          type="button"
          className="bottom-nav-item bottom-nav-item-create"
          onClick={() => setCreateSheetOpen(true)}
          aria-label="Новый проект"
        >
          <span className="nav-plus-circle">
            <IconPlus size={22} />
          </span>
          <span className="nav-label-desktop">Новый проект</span>
          <span className="nav-label-mobile">Создать</span>
        </button>

        <Link
          href="/notifications"
          className={`bottom-nav-item ${pathname.startsWith("/notifications") ? "active" : ""}`}
        >
          <span className="nav-icon-wrap">
            <IconBell size={22} />
            {unread > 0 ? <span className="nav-badge">{unread > 99 ? "99+" : unread}</span> : null}
          </span>
          <span className="nav-label-desktop">Уведомления</span>
          <span className="nav-label-mobile">События</span>
        </Link>

        <button
          type="button"
          className={`bottom-nav-item bottom-nav-item-profile ${pathname.startsWith("/profile") ? "active" : ""}`}
          onClick={() => setAccountSheetOpen(true)}
          aria-label="Профиль и подписи"
        >
          <span className="nav-profile-pill">
            <span className="row" style={{ gap: 8, flexWrap: "nowrap", minWidth: 0 }}>
              <UserAvatar name={activeName} photo={activePhoto} className="avatar-circle" />
              <span className="header-title-truncate" style={{ display: "none" }}>{activeName}</span>
            </span>
            <IconChevronDown size={14} />
          </span>
          <span className="header-title-truncate" style={{ maxWidth: 130 }}>{activeName}</span>
        </button>
      </nav>

      <main className="app-main">{children}</main>

      {/* Figma Bottom Sheet: Создать */}
      {createSheetOpen ? (
        <div className="sheet-backdrop" onClick={() => setCreateSheetOpen(false)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h2 className="sheet-title">Создать</h2>
            <button
              type="button"
              className="sheet-option"
              onClick={() => setCreateType("agreement")}
            >
              <span className="sheet-option-left">
                <UserAvatar name={activeName} photo={activePhoto} className="avatar-circle avatar-circle-tint" />
                <span>
                  <div style={{ fontWeight: 700 }}>Согласование</div>
                  <div className="muted" style={{ fontSize: 12 }}>Документ с разделами и обязательными голосами</div>
                </span>
              </span>
              <span className={`radio-dot ${createType === "agreement" ? "checked" : ""}`} />
            </button>

            <button
              type="button"
              className="sheet-option"
              onClick={() => setCreateType("vote")}
            >
              <span className="sheet-option-left">
                <UserAvatar name={activeName} photo={activePhoto} className="avatar-circle avatar-circle-tint" />
                <span>
                  <div style={{ fontWeight: 700 }}>Голосование</div>
                  <div className="muted" style={{ fontSize: 12 }}>Быстрый опрос участников по решению</div>
                </span>
              </span>
              <span className={`radio-dot ${createType === "vote" ? "checked" : ""}`} />
            </button>

            <div className="row" style={{ marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setCreateSheetOpen(false)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => {
                  setCreateSheetOpen(false);
                  router.push(createType === "vote" ? "/agreements/new?mode=vote" : "/agreements/new");
                }}
              >
                Продолжить
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Figma Bottom Sheet: Сменить аккаунт (мульти-подпись) */}
      {accountSheetOpen ? (
        <div className="sheet-backdrop" onClick={() => setAccountSheetOpen(false)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="spread" style={{ marginBottom: 12 }}>
              <h2 className="sheet-title" style={{ marginBottom: 0 }}>Сменить аккаунт</h2>
              <Link
                href="/profile"
                className="btn btn-sm btn-secondary"
                onClick={() => setAccountSheetOpen(false)}
              >
                Профиль
              </Link>
            </div>

            {signatures.length > 0 ? (
              signatures.map((sig) => (
                <button
                  key={sig.id}
                  type="button"
                  className="sheet-option"
                  disabled={switchingSig}
                  onClick={() => (sig.isActive ? setAccountSheetOpen(false) : activateSignature(sig.id))}
                >
                  <span className="sheet-option-left">
                    <UserAvatar name={sig.name} photo={sig.photo} className="avatar-circle avatar-circle-lg avatar-circle-tint" />
                    <span>
                      <div style={{ fontWeight: 700 }}>{sig.name}</div>
                      <div className="muted" style={{ fontSize: 12 }}>{sig.isActive ? "Активная подпись" : "Нажмите, чтобы выбрать"}</div>
                    </span>
                  </span>
                  <span className={`radio-dot ${sig.isActive ? "checked" : ""}`} />
                </button>
              ))
            ) : (
              <p className="muted" style={{ fontSize: 14 }}>Подпись: {activeName}</p>
            )}

            <div className="row" style={{ marginTop: 18 }}>
              <Link
                href="/profile"
                className="btn btn-outline"
                style={{ width: "100%" }}
                onClick={() => setAccountSheetOpen(false)}
              >
                <IconPlus size={16} />
                Создать новую подпись / настройки профиля
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
