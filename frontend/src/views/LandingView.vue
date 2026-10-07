<template>
  <div class="concord-page concord-landing">
    <ConcordPageHeader chrome>
      <template #left>
        <h1 class="concord-page-header__brand">
          <ConcordLogoMark size="sm" />
          <span class="concord-page-header__brand-name">Concord</span>
        </h1>
      </template>
      <template #right>
        <router-link v-if="auth.isAuthenticated" class="concord-btn concord-btn--ghost" to="/agreements">К согласованиям</router-link>
        <router-link v-else class="concord-btn concord-btn--primary" to="/login">Войти</router-link>
      </template>
    </ConcordPageHeader>

    <section id="concord-main" class="concord-landing-hero">
      <h2 class="concord-landing-hero__title">Документ не готов, пока не сказали все.</h2>
      <p class="concord-landing-hero__lead">
        Разделы, голоса и подписи в одном месте. Согласование проходит, только если каждый участник ответил «да».
      </p>
      <div class="concord-landing-hero__actions">
        <router-link v-if="auth.isAuthenticated" class="concord-btn concord-btn--primary" to="/agreements">Открыть согласования</router-link>
        <router-link v-else class="concord-btn concord-btn--primary" to="/login">Войти</router-link>
      </div>
      <article class="concord-clause">
        <p>Разделы собирают текст, файлы и участников.</p>
        <p>Голос «нет» остаётся с комментарием.</p>
        <p>Документ закрывается, когда ответили все.</p>
      </article>
    </section>
  </div>
</template>

<script setup>
import ConcordPageHeader from '../components/concord/ConcordPageHeader.vue'
import ConcordLogoMark from '../components/concord/ConcordLogoMark.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
</script>

<style scoped>
.concord-landing {
  min-height: 100vh;
  background: var(--concord-shell-muted);
}

.concord-landing-hero {
  max-width: 816px;
  margin: 24px auto 48px;
  padding: 56px 72px 72px;
  background: #fff;
  box-shadow: 0 0 0 0.5px rgba(60, 64, 67, 0.08), 0 1px 3px rgba(60, 64, 67, 0.16);
}

.concord-landing-hero__title {
  margin: 0 0 1rem;
  font-size: clamp(1.75rem, 5vw, 2.25rem);
  font-weight: var(--concord-weight-semibold);
  letter-spacing: var(--concord-tracking-title);
  line-height: var(--concord-leading-tight);
}

.concord-landing-hero__lead {
  margin: 0 0 1.5rem;
  color: var(--concord-text-muted);
  line-height: var(--concord-leading-relaxed);
}

.concord-landing-hero__actions {
  display: flex;
  gap: 0.75rem;
}

.concord-landing-hero__actions .concord-btn {
  width: fit-content;
  flex: 0 0 auto;
  align-self: flex-start;
  padding-inline: 1.4rem;
}

.concord-clause {
  margin-top: 2.25rem;
  max-width: 36rem;
  padding: 0.2rem 0 0.2rem 1.1rem;
  border-left: 3px solid var(--concord-primary);
}

.concord-clause p {
  margin: 0;
  padding: 0.85rem 0;
  border-bottom: 1px solid var(--concord-divider);
  line-height: 1.45;
}

.concord-clause p:last-child {
  border-bottom: none;
}

.concord-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 1.1rem;
  border-radius: 18px;
  font-weight: 500;
  text-decoration: none;
}

.concord-btn {
  white-space: nowrap;
  transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease;
}

.concord-btn--primary {
  background: var(--concord-primary);
  color: #fff;
}

.concord-btn--primary:hover {
  background: var(--concord-primary-hover);
}

.concord-btn--ghost {
  background: var(--concord-surface);
  color: var(--concord-text);
  border: 1px solid var(--concord-border);
}

.concord-btn--ghost:hover {
  border-color: var(--concord-primary);
  color: var(--concord-primary);
}
</style>
