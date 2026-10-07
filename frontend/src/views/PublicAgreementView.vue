<template>
  <div v-if="item" class="concord-page concord-public">
    <header class="concord-public__head">
      <p class="concord-public__mark">Concord</p>
      <h1>{{ item.title }}</h1>
      <p v-if="item.description">{{ item.description }}</p>
    </header>
    <main id="concord-main">
      <section v-for="section in item.sections" :key="section.id" class="concord-public__section">
        <h2>{{ section.name }}</h2>
        <div v-for="block in section.blocks" :key="block.id">
          <h3 v-if="block.title">{{ block.title }}</h3>
          <p class="concord-public__body">{{ block.content?.body }}</p>
        </div>
      </section>
    </main>
  </div>
  <p v-else id="concord-main" class="concord-empty">Загрузка…</p>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import api from '../services/api'

const route = useRoute()
const item = ref(null)

onMounted(async () => {
  const { data } = await api.get(`/api/agreements/public/${route.params.token}`)
  item.value = data.data
})
</script>

<style scoped>
.concord-public {
  max-width: none;
  min-height: 100vh;
  margin: 0;
  padding: 24px 16px 48px;
  background: #f8f9fa;
}
.concord-public__head,
.concord-public main {
  max-width: 816px;
  margin: 0 auto;
  padding-left: 72px;
  padding-right: 72px;
  background: #fff;
}
.concord-public__head { padding-top: 48px; }
.concord-public main {
  padding-bottom: 72px;
  box-shadow: 0 0 0 0.5px rgba(60, 64, 67, 0.08), 0 1px 3px rgba(60, 64, 67, 0.16);
}
.concord-public__head h1 {
  margin: 0.35rem 0 0.75rem;
  font-size: clamp(1.6rem, 4vw, 2.1rem);
  letter-spacing: var(--concord-tracking-title);
  line-height: 1.2;
}
.concord-public__mark {
  margin: 0;
  color: var(--concord-primary);
  font-weight: var(--concord-weight-semibold);
}
.concord-public__section {
  margin-top: 1.5rem;
  padding-top: 0.25rem;
}
.concord-public__section h2 {
  margin: 0 0 0.6rem;
  font-size: 1.15rem;
}
.concord-public__body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.5;
}
</style>
