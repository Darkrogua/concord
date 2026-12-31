import Link from "next/link";
import { ConcordLogo, IconCheck, IconFlame, IconStar, IconCopy } from "@/components/Icons";

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" className="brand">
          <ConcordLogo size={36} />
          <span>Concord</span>
        </Link>
        <div className="row">
          <Link href="/login" className="btn btn-ghost btn-sm">Войти</Link>
          <Link href="/register" className="btn btn-primary btn-sm">Регистрация</Link>
        </div>
      </header>

      <section className="landing-hero">
        <div>
          <span className="landing-eyebrow">Сервис согласования документов</span>
          <h1 className="landing-h1">
            Документ готов,<br />
            когда согласовали <span className="landing-accent">все.</span>
          </h1>
          <p className="landing-lead">
            Разделы, файлы, подписи и голоса участников в одном аккуратном пространстве.
            Прозрачный статус по каждому пункту и контроль сроков без бесконечных переписок.
          </p>
          <div className="row">
            <Link href="/register" className="btn btn-primary">Зарегистрироваться</Link>
            <Link href="/login" className="btn btn-outline">Войти в аккаунт</Link>
          </div>
        </div>

        {/* Live preview card combining Figma card + voting summary in nopreset style */}
        <div className="stack">
          <div className="agreement-card" style={{ cursor: "default" }}>
            <div className="agreement-card-meta">
              <span className="agreement-card-code">#308</span>
              <span>Создана: 20.12.2026</span>
            </div>
            <h2 className="agreement-card-title">
              Договор № 154 — Разработка и запуск новой версии сайта
            </h2>
            <div className="agreement-card-mid">
              <div className="urgency-block">
                <IconFlame size={24} className="flame-icon flame-normal" />
                <div>
                  <div className="deadline-line deadline-normal">
                    <span>28.12.2026</span>
                    <span>(8 дней)</span>
                  </div>
                  <div className="author-line">Александр Аблизин</div>
                </div>
              </div>
              <div className="avatar-stack">
                <span className="avatar-stack-item avatar-stack-count">12</span>
                <span className="avatar-stack-item">И</span>
                <span className="avatar-stack-item">Е</span>
                <span className="avatar-stack-item">М</span>
              </div>
            </div>
            <div className="agreement-card-footer">
              <span className="status-text status-awaiting">Ждет согласования</span>
              <div className="card-actions">
                <span className="icon-btn icon-btn-sm"><IconStar size={16} /></span>
                <span className="icon-btn icon-btn-sm"><IconCopy size={16} /></span>
                <span className="vote-ratio">
                  <span className="vote-ratio-yes">9</span>
                  <span className="vote-ratio-total">/12</span>
                </span>
              </div>
            </div>
            <div className="progress-track">
              <span className="progress-fill" style={{ width: "75%" }} />
            </div>
          </div>

          <div className="vote-summary-card stack-sm">
            <div className="spread">
              <strong style={{ fontSize: 14 }}>Итоги по разделу «Дизайн»</strong>
              <span className="badge badge-completed"><IconCheck size={13} /> 75% за</span>
            </div>
            <div className="vote-bar-row">
              <div className="vote-bar-label">
                <span>Согласовано</span>
                <span style={{ color: "var(--concord-primary)" }}>75%</span>
              </div>
              <div className="progress-track">
                <span className="progress-fill" style={{ width: "75%" }} />
              </div>
            </div>
            <div className="vote-bar-row">
              <div className="vote-bar-label">
                <span>Не согласовано</span>
                <span style={{ color: "var(--concord-red)" }}>15%</span>
              </div>
              <div className="progress-track">
                <span className="progress-fill progress-fill-red" style={{ width: "15%" }} />
              </div>
            </div>
            <div className="vote-bar-row">
              <div className="vote-bar-label">
                <span>Не голосовали</span>
                <span className="muted">10%</span>
              </div>
              <div className="progress-track">
                <span className="progress-fill progress-fill-muted" style={{ width: "10%" }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-grid">
        <div className="card stack-sm">
          <strong style={{ fontSize: 17 }}>Разделы и блоки</strong>
          <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            Собирайте согласование из текста, файлов, галерей, ссылок и кода. Назначайте своих участников на каждый раздел.
          </p>
        </div>
        <div className="card stack-sm">
          <strong style={{ fontSize: 17 }}>Единогласное решение</strong>
          <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            Каждый участник голосует «Да» или «Нет» с обязательным комментарием при отказе. Прогресс обновляется сразу.
          </p>
        </div>
        <div className="card stack-sm">
          <strong style={{ fontSize: 17 }}>Мульти-подписи и контроль</strong>
          <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            Переключайте рабочие подписи в один клик, отслеживайте дедлайны и получайте уведомления на почту.
          </p>
        </div>
      </section>
    </div>
  );
}
