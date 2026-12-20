"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";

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

  async function load() {
    const data = await api<{ user: User }>("/api/auth/me");
    setUser(data.user);
    setName(data.user.name);
    document.documentElement.classList.toggle("dark", data.user.theme === "dark");
  }

  useEffect(() => { load(); }, []);
  if (!user) return <div className="page">Загрузка…</div>;

  return (
    <div>
      <header className="header"><div className="brand">Профиль</div></header>
      <div className="page stack">
        <div className="card">
          <label className="field"><span>Имя</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <p className="muted">{user.email}</p>
          <label className="row"><input type="checkbox" checked={user.theme === "dark"} onChange={async (e) => {
            const theme = e.target.checked ? "dark" : "light";
            await api("/api/user", { method: "PUT", body: JSON.stringify({ name, theme }) });
            await load();
          }} /> Тёмная тема</label>
          <button className="btn btn-primary" onClick={async () => { await api("/api/user", { method: "PUT", body: JSON.stringify({ name, theme: user.theme }) }); await load(); }}>Сохранить</button>
        </div>
        <div className="card stack">
          <strong>Подписи</strong>
          {user.signatures.map((item) => (
            <div key={item.id} className="spread">
              <span>{item.name}{item.isActive ? " · активна" : ""}</span>
              {!item.isActive ? <button className="btn btn-secondary" onClick={async () => { await api(`/api/signatures/${item.id}/activate`, { method: "POST" }); await load(); }}>Сменить</button> : null}
            </div>
          ))}
          <div className="row">
            <input className="input" placeholder="Новая подпись" value={signature} onChange={(e) => setSignature(e.target.value)} />
            <button className="btn btn-secondary" onClick={async () => { await api("/api/signatures", { method: "POST", body: JSON.stringify({ name: signature }) }); setSignature(""); await load(); }}>Добавить</button>
          </div>
        </div>
        <button className="btn btn-secondary" onClick={async () => { await api("/api/auth/logout", { method: "POST" }); router.push("/login"); }}>Выйти</button>
        <div className="card">
          <label className="field"><span>Пароль для удаления аккаунта</span><input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button className="btn btn-danger" onClick={async () => { await api("/api/user", { method: "DELETE", body: JSON.stringify({ password }) }); router.push("/"); }}>Удалить аккаунт</button>
        </div>
      </div>
    </div>
  );
}
