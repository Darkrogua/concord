<template>
  <ConcordPageShell title="Новый пароль">
    <form class="concord-form" @submit.prevent="submit">
      <label class="concord-field"><span>Email</span><InputText v-model="email" type="email" name="email" autocomplete="email" spellcheck="false" class="w-full" /></label>
      <label class="concord-field"><span>Новый пароль</span><Password v-model="password" :feedback="false" fluid toggleMask class="w-full" inputClass="w-full" autocomplete="new-password" /></label>
      <label class="concord-field"><span>Повтор пароля</span><Password v-model="password_confirmation" :feedback="false" fluid toggleMask class="w-full" inputClass="w-full" autocomplete="new-password" /></label>
      <div v-if="error" id="reset-error" role="alert" tabindex="-1">
        <Message severity="error">{{ error }}</Message>
      </div>
      <Button type="submit" label="Сохранить пароль" :loading="loading" />
    </form>
  </ConcordPageShell>
</template>

<script setup>
import { nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ConcordPageShell from '../components/ConcordPageShell.vue'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const email = ref(route.query.email || '')
const password = ref('')
const password_confirmation = ref('')
const loading = ref(false)
const error = ref('')

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await auth.resetPassword({
      token: route.query.token,
      email: email.value,
      password: password.value,
      password_confirmation: password_confirmation.value,
    })
    router.push('/login')
  } catch (e) {
    error.value = e.response?.data?.message || 'Не удалось сохранить пароль. Запросите новую ссылку.'
    await nextTick()
    document.getElementById('reset-error')?.focus()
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
