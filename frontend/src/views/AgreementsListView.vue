<template>
  <div class="concord-page">
    <ConcordPageHeader>
      <template #left>
        <h1 class="concord-page-header__brand">
          <ConcordLogoMark size="sm" />
          <span class="concord-page-header__brand-name">Concord</span>
        </h1>
      </template>
      <template #right>
        <div class="concord-page-header__actions">
          <router-link class="concord-icon-btn" to="/agreements/create" aria-label="Создать согласование">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 6v12M6 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </router-link>
        </div>
      </template>
    </ConcordPageHeader>

    <div class="concord-tabs-wrap">
      <div class="concord-tabs" role="tablist" aria-label="Фильтры списка">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          role="tab"
          :class="['concord-tabs__item', { 'concord-tabs__item--active': group === tab.value }]"
          :aria-selected="group === tab.value"
          @click="selectTab(tab.value)"
        >
          <span>{{ tab.label }}</span>
          <span v-if="counts" class="concord-tabs__count">{{ counts[tab.value] ?? 0 }}</span>
        </button>
      </div>
    </div>

    <main v-if="loading" id="concord-main" class="concord-list concord-card-skeleton" aria-busy="true" aria-label="Загрузка…">
      <article v-for="n in 3" :key="n" class="concord-card concord-card-skeleton__card" aria-hidden="true">
        <div class="concord-card-skeleton__header">
          <span class="concord-card-skeleton__bone concord-card-skeleton__bone--number" />
          <span class="concord-card-skeleton__bone concord-card-skeleton__bone--status" />
        </div>
        <span class="concord-card-skeleton__bone concord-card-skeleton__bone--title" />
      </article>
    </main>

    <main v-else id="concord-main" ref="listEl" class="concord-list">
      <AgreementCard
        v-for="item in cards"
        :key="item.id"
        :agreement="item"
        @open="openAgreement"
        @toggle-favorite="favorite"
      />
      <div v-if="!cards.length" class="concord-empty">
        <p>{{ emptyCopy }}</p>
        <router-link v-if="group === 'incoming' || group === 'all'" to="/agreements/create">Создать согласование</router-link>
      </div>
    </main>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ConcordPageHeader from '../components/concord/ConcordPageHeader.vue'
import ConcordLogoMark from '../components/concord/ConcordLogoMark.vue'
import AgreementCard from '../components/concord/AgreementCard.vue'
import { normalizeAgreement } from '../components/concord/agreement-card-utils.js'
import api from '../services/api'

const PAGE_SIZE = 5

const router = useRouter()
const route = useRoute()
const items = ref([])
const counts = ref(null)
const loading = ref(false)
const loadingMore = ref(false)
const page = ref(1)
const lastPage = ref(1)
const listEl = ref(null)
let requestId = 0
const groups = ['incoming', 'outgoing', 'favorites', 'archive', 'all']
const group = computed(() => (groups.includes(String(route.query.group)) ? String(route.query.group) : 'incoming'))
const emptyCopy = computed(() => ({
  incoming: 'Входящих пока нет. Создайте согласование и отправьте его участникам.',
  outgoing: 'Исходящих пока нет.',
  favorites: 'В избранном пока пусто.',
  archive: 'Архив пуст.',
  all: 'Согласований пока нет.',
}[group.value]))

const tabs = [
  { label: 'Входящие', value: 'incoming' },
  { label: 'Исходящие', value: 'outgoing' },
  { label: 'Избранное', value: 'favorites' },
  { label: 'Архив', value: 'archive' },
  { label: 'Все', value: 'all' },
]

const cards = computed(() => items.value.map(normalizeAgreement))
const hasMore = computed(() => page.value < lastPage.value)

async function load({ append = false } = {}) {
  if (append) {
    if (loading.value || loadingMore.value || page.value >= lastPage.value) return
    loadingMore.value = true
  } else {
    loading.value = true
    page.value = 1
    lastPage.value = 1
    items.value = []
  }

  const id = ++requestId
  const nextPage = append ? page.value + 1 : 1

  try {
    const { data } = await api.get('/api/agreements', {
      params: { group: group.value, sort: 'newest', page: nextPage, per_page: PAGE_SIZE },
    })
    if (id !== requestId) return
    page.value = data.meta.current_page
    lastPage.value = data.meta.last_page
    if (data.meta.counts) counts.value = data.meta.counts
    items.value = append ? items.value.concat(data.data) : data.data
  } finally {
    if (id === requestId) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

function maybeLoadMore() {
  const el = listEl.value
  if (!el || !hasMore.value || loading.value || loadingMore.value) return
  const nearEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 48
  if (nearEnd) load({ append: true })
}

function onListScroll() {
  maybeLoadMore()
}

function selectTab(value) {
  router.replace({ query: { group: value } })
}

watch(group, () => load())

watch([loading, () => cards.value.length], async () => {
  await nextTick()
  const el = listEl.value
  if (!el) return
  el.removeEventListener('scroll', onListScroll)
  el.addEventListener('scroll', onListScroll, { passive: true })
  maybeLoadMore()
})

function openAgreement(id) {
  router.push(`/agreements/${id}`)
}

async function favorite(id) {
  const item = items.value.find((row) => row.id === id)
  if (!item) return
  const previous = Boolean(item.is_favorite)
  item.is_favorite = !previous
  if (counts.value) {
    counts.value = {
      ...counts.value,
      favorites: Math.max(0, counts.value.favorites + (item.is_favorite ? 1 : -1)),
    }
  }
  try {
    const { data } = await api.post(`/api/agreements/${id}/favorite`)
    item.is_favorite = Boolean(data.favorited)
    if (group.value === 'favorites' && !item.is_favorite) {
      items.value = items.value.filter((row) => row.id !== id)
    }
  } catch {
    item.is_favorite = previous
    if (counts.value) {
      counts.value = {
        ...counts.value,
        favorites: Math.max(0, counts.value.favorites + (previous ? 1 : -1)),
      }
    }
  }
}

onMounted(load)
onBeforeUnmount(() => listEl.value?.removeEventListener('scroll', onListScroll))
</script>

<style scoped>
.concord-list__empty {
  margin: 2rem 0;
  text-align: center;
  color: var(--concord-text-muted);
}
</style>
