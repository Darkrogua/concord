import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="spread">
        <div className="brand">
          <span className="logo">C</span>
          Concord
        </div>
        <div className="row">
          <Link href="/login" className="btn btn-ghost">Войти</Link>
          <Link href="/register" className="btn btn-primary">Регистрация</Link>
        </div>
      </header>
      <section className="landing-hero">
        <p className="muted">Согласование документов</p>
        <h1>Документ не готов, пока не сказали все.</h1>
        <p className="muted" style={{ fontSize: 18, maxWidth: 560 }}>
          Разделы, голоса и подписи в одном месте. Согласование проходит, только если каждый участник ответил «да».
        </p>
        <div className="row" style={{ marginTop: 24 }}>
          <Link href="/register" className="btn btn-primary">Начать</Link>
          <Link href="/login" className="btn btn-secondary">Войти</Link>
        </div>
      </section>
    </div>
  );
}
