"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

type User = {
  id: string;
  name: string;
  theme: string;
  activeSignature?: { name: string } | null;
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api<{ user: User | null }>("/api/auth/me")
      .then((data) => {
        if (!data.user) {
          router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
          return;
        }
        setUser(data.user);
        document.documentElement.classList.toggle("dark", data.user.theme === "dark");
      })
      .catch(() => router.replace("/login"));
    api<{ unread: number }>("/api/notifications")
      .then((data) => setUnread(data.unread || 0))
      .catch(() => setUnread(0));
  }, [pathname, router]);

  if (!user) {
    return <div className="page muted">Загрузка…</div>;
  }

  return (
    <div className="app-shell">
      <nav className="bottom-nav" aria-label="Навигация">
        <Link href="/agreements" className={pathname.startsWith("/agreements") && pathname !== "/agreements/new" ? "active" : ""}>
          Согласования
        </Link>
        <Link href="/settings" className={pathname.startsWith("/settings") || pathname.startsWith("/groups") ? "active" : ""}>
          Настройки
        </Link>
        <Link href="/agreements/new" className="nav-plus" aria-label="Создать">
          + Создать
        </Link>
        <Link href="/notifications" className={pathname.startsWith("/notifications") ? "active" : ""}>
          События{unread ? ` · ${unread}` : ""}
        </Link>
        <Link href="/profile" className={pathname.startsWith("/profile") ? "active" : ""}>
          {user.activeSignature?.name || user.name}
        </Link>
      </nav>
      <div>{children}</div>
    </div>
  );
}
