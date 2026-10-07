<template>
  <ConcordPageShell title="Сброс пароля">
    <form class="concord-form" @submit.prevent="submit">
      <label class="concord-field"><span>Email</span><InputText v-model="email" type="email" name="email" autocomplete="email" spellcheck="false" class="w-full" /></label>
      <div v-if="done" role="status">
        <Message severity="success">Если этот email зарегистрирован, ссылка для сброса уже в письме.</Message>
      </div>
      <Button type="submit" label="Отправить ссылку" :loading="loading" />
      <router-link to="/login">Назад ко входу</router-link>
    </form>
  </ConcordPageShell>
</template>

<script setup>
import { ref } from 'vue'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ConcordPageShell from '../components/ConcordPageShell.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const email = ref('')
const loading = ref(false)
const done = ref(false)

async function submit() {
  loading.value = true
  try {
    await auth.forgotPassword(email.value)
    done.value = true
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.concord-form { display: flex; flex-direction: column; gap: 1.35rem; }
.concord-field { display: flex; flex-direction: column; gap: 0.55rem; color: var(--concord-text); font-size: 15px; }
.w-full { width: 100%; }
</style>
