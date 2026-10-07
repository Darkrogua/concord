<template>
  <div class="concord-page">
    <ConcordPageHeader :title="title" :show-back="showBack" @back="router.back()" />
    <main id="concord-main" class="concord-page__content">
      <slot />
    </main>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import ConcordPageHeader from './concord/ConcordPageHeader.vue'

defineProps({
  title: { type: String, required: true },
  showBack: { type: Boolean, default: false },
})

const router = useRouter()
</script>

<style scoped>
.concord-page__content {
  padding: 1.5rem var(--concord-page-gutter) 3rem;
}
</style>
