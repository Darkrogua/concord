"use client";

import { useEffect, useState } from "react";
import { api } from "./client";

type StorageData = Record<string, number>;

export function useTabViews(active: string, latest: StorageData) {
  const [userId, setUserId] = useState<string | null>(null);
  const [seen, setSeen] = useState<StorageData>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ user: { id: string } | null }>("/api/auth/me")
      .then(({ user }) => {
        if (cancelled || !user) return;
        let stored: StorageData = {};
        try {
          const raw = localStorage.getItem("concord:tabs-seen:" + user.id);
          const parsed = raw ? JSON.parse(raw) : {};
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) stored = parsed;
        } catch {
          // Storage may be unavailable.
        }
        setSeen(stored);
        setUserId(user.id);
        setReady(true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const activeLatest = latest[active] || 0;

  useEffect(() => {
    if (!ready || !userId) return;
    const key = "concord:tabs-seen:" + userId;
    setSeen((previous) => {
      const next = { ...previous, [active]: Math.max(Date.now(), previous[active] || 0, activeLatest) };
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Keep the in-memory state.
      }
      return next;
    });
  }, [active, activeLatest, ready, userId]);

  return (tab: string) => {
    if (!ready || tab === active) return false;
    return (latest[tab] || 0) > (Number(seen[tab]) || 0);
  };
}
