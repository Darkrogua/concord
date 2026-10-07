<template>
  <form class="concord-page concord-docs" @submit.prevent="save">
    <header class="concord-docs__bar">
      <button type="button" class="concord-docs__back" aria-label="Назад" @click="router.back()">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M14 6 8 12l6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      <InputText
        v-model="form.title"
        name="title"
        autocomplete="off"
        class="concord-docs__name"
        placeholder="Документ без названия"
        aria-label="Название"
      />
      <div class="concord-docs__actions">
        <Button v-if="isEdit" type="button" text label="Запустить" @click="publish" />
        <button type="submit" class="concord-docs__save" :disabled="loading">
          {{ loading ? 'Сохранение…' : 'Сохранить' }}
        </button>
      </div>
    </header>

    <main id="concord-main" class="concord-docs__stage">
      <article class="concord-docs__page">
        <Textarea
          v-model="form.description"
          name="description"
          class="concord-docs__body"
          placeholder="Начните писать"
          aria-label="Описание"
          rows="12"
          autoResize
        />
        <label class="concord-docs__when">
          <span>Срок</span>
          <DatePicker v-model="form.deadline" showTime hourFormat="24" placeholder="Выберите дату" />
        </label>
        <div v-if="error" class="concord-docs__error" role="alert">
          <Message severity="error">{{ error }}</Message>
        </div>
    <div v-if="isEdit" class="concord-editor-sections">
      <div class="concord-editor-sections__head">
        <h2>Разделы</h2>
        <Button size="small" label="Добавить" @click="addSection" />
      </div>
      <article v-for="section in sections" :key="section.id" class="concord-card concord-card--flat">
        <label class="concord-field">
          <span>Название раздела</span>
          <InputText v-model="section.name" autocomplete="off" class="w-full mb-2" @change="saveSection(section)" />
        </label>
        <div v-for="block in section.blocks" :key="block.id" class="concord-form">
          <label class="concord-field">
            <span>Заголовок блока</span>
            <InputText v-model="block.title" placeholder="О чём этот блок…" class="w-full" @change="saveBlock(block)" />
          </label>
          <label class="concord-field">
            <span>Текст</span>
            <Textarea v-model="block.content.body" rows="3" class="w-full" @change="saveBlock(block)" />
          </label>
        </div>
        <Button size="small" label="Добавить блок" @click="addBlock(section)" />
      </article>
    </div>
      </article>
    </main>
  </form>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import DatePicker from 'primevue/datepicker'
import Button from 'primevue/button'
import Message from 'primevue/message'
import api from '../services/api'

const route = useRoute()
const router = useRouter()
const isEdit = computed(() => Boolean(route.params.id))
const form = reactive({ title: '', description: '', deadline: null, publish_date: null })
const sections = ref([])
const loading = ref(false)
const error = ref('')
const newBlockType = ref('text')

function toIso(value) {
  return value ? new Date(value).toISOString() : null
}

async function load() {
  if (!isEdit.value) return
  const { data } = await api.get(`/api/agreements/${route.params.id}`)
  const item = data.data
  form.title = item.title
  form.description = item.description
  form.deadline = item.deadline ? new Date(item.deadline) : null
  form.publish_date = item.publish_date ? new Date(item.publish_date) : null
  sections.value = (item.sections || []).map((section) => ({
    ...section,
    blocks: (section.blocks || []).map((block) => ({
      ...block,
      content: { body: block.content?.body || block.content?.text || '' },
    })),
  }))
}

async function save() {
  loading.value = true
  error.value = ''
  try {
    const payload = {
      title: form.title,
      description: form.description,
      deadline: toIso(form.deadline),
      publish_date: toIso(form.publish_date),
    }
    if (isEdit.value) {
      await api.put(`/api/agreements/${route.params.id}`, payload)
    } else {
      const { data } = await api.post('/api/agreements', payload)
      await router.replace(`/agreements/${data.data.id}/edit`)
    }
  } catch (e) {
    error.value = Object.values(e.response?.data?.errors || {}).flat().join(' ') || 'Ошибка сохранения'
  } finally {
    loading.value = false
  }
}

async function publish() {
  await save()
  await api.post(`/api/agreements/${route.params.id}/publish`)
  router.push(`/agreements/${route.params.id}`)
}

async function addSection() {
  const { data } = await api.post(`/api/agreements/${route.params.id}/sections`, { name: 'Новый раздел' })
  sections.value.push(data.data)
}

async function saveSection(section) {
  await api.put(`/api/sections/${section.id}`, {
    name: section.name,
    participants_see_each_other: section.participants_see_each_other,
    show_results_before_vote: section.show_results_before_vote,
    reset_votes: true,
  })
}

async function addBlock(section) {
  const { data } = await api.post(`/api/sections/${section.id}/blocks`, {
    type: newBlockType.value,
    content: { body: '' },
  })
  section.blocks = [...(section.blocks || []), { ...data.data, content: { body: '' } }]
}

async function saveBlock(block) {
  await api.put(`/api/blocks/${block.id}`, {
    title: block.title,
    content: { body: block.content?.body || '' },
  })
}

onMounted(load)
</script>

<style scoped>
.concord-docs {
  min-height: 100dvh;
  background: #f8f9fa;
}
.concord-docs__bar {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 64px;
  padding: 8px 16px 8px 8px;
  background: #fff;
  border-bottom: 1px solid #e0e0e0;
  position: sticky;
  top: 0;
  z-index: 20;
}
.concord-docs__back {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #5f6368;
  cursor: pointer;
}
.concord-docs__back:hover { background: #f1f3f4; }
.concord-docs__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.concord-docs__save {
  height: 36px;
  padding: 0 22px;
  border: 0;
  border-radius: 18px;
  background: #1a73e8;
  color: #fff;
  font: 500 14px/1 Roboto, Arial, sans-serif;
  cursor: pointer;
}
.concord-docs__save:hover { background: #1765cc; }
.concord-docs__save:disabled { opacity: 0.7; cursor: default; }
.concord-docs__stage {
  padding: 24px 16px 48px;
}
.concord-docs__page {
  max-width: 816px;
  min-height: 68vh;
  margin: 0 auto;
  padding: 56px 72px 88px;
  background: #fff;
  box-shadow: 0 0 0 0.5px rgba(60, 64, 67, 0.08), 0 1px 3px rgba(60, 64, 67, 0.16);
}
.concord-docs__when {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 28px;
  color: #5f6368;
  font-size: 14px;
}
.concord-docs__error { margin-top: 16px; }
.concord-editor-sections { margin-top: 32px; }
.concord-editor-sections__head { display: flex; justify-content: space-between; align-items: center; }
.concord-card--flat { padding: 1rem 0; margin-bottom: 0.75rem; border-top: 1px solid #e8eaed; }
.concord-field { display: flex; flex-direction: column; gap: 0.45rem; }
.w-full { width: 100%; }
.mb-2 { margin-bottom: 0.5rem; }
@media (max-width: 720px) {
  .concord-docs__page { padding: 28px 20px 48px; }
}
</style>
