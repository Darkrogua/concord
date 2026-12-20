"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/client";

function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const [message, setMessage] = useState("Подтверждаем email…");

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setMessage("Нет токена подтверждения");
      return;
    }
    api("/api/auth/verify", { method: "POST", body: JSON.stringify({ token }) })
      .then(() => router.replace("/agreements"))
      .catch((err) => setMessage(err instanceof Error ? err.message : "Не удалось подтвердить email"));
  }, [params, router]);

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <p>{message}</p>
        <Link href="/login">Ко входу</Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense><Verify /></Suspense>;
}
