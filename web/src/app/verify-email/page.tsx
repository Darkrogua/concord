"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { ConcordLogo } from "@/components/Icons";

function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const [message, setMessage] = useState("Подтверждаем email…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setMessage("Нет токена подтверждения");
      setFailed(true);
      return;
    }
    api("/api/auth/verify", { method: "POST", body: JSON.stringify({ token }) })
      .then(() => router.replace("/agreements"))
      .catch((err) => {
        setMessage(err instanceof Error ? err.message : "Не удалось подтвердить email");
        setFailed(true);
      });
  }, [params, router]);

  return (
    <div className="auth-wrap">
      <div className="card auth-card stack" style={{ alignItems: "center", textAlign: "center" }}>
        <ConcordLogo size={44} />
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Подтверждение почты</h1>
        <p className={failed ? "error" : "muted"} style={{ margin: 0 }}>{message}</p>
        <Link href="/login" className="btn btn-primary" style={{ width: "100%" }}>Ко входу</Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense><Verify /></Suspense>;
}
