<template>
  <ConcordPageShell title="Регистрация">
    <form class="concord-form" @submit.prevent="submit">
      <label class="concord-field"><span>Имя</span><InputText v-model="name" name="name" autocomplete="name" class="w-full" /></label>
      <label class="concord-field"><span>Email</span><InputText v-model="email" type="email" name="email" autocomplete="email" spellcheck="false" class="w-full" /></label>
      <label class="concord-field"><span>Пароль</span><Password v-model="password" :feedback="false" fluid toggleMask class="w-full" inputClass="w-full" autocomplete="new-password" /></label>
      <label class="concord-field"><span>Повтор пароля</span><Password v-model="password_confirmation" :feedback="false" fluid toggleMask class="w-full" inputClass="w-full" autocomplete="new-password" /></label>
      <div v-if="error" id="register-error" role="alert" tabindex="-1">
        <Message severity="error">{{ error }}</Message>
      </div>
      <Button type="submit" label="Создать аккаунт" :loading="loading" />
      <router-link to="/login">Уже есть аккаунт</router-link>
    </form>
  </ConcordPageShell>
</template>

<script setup>
import { nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'
import ConcordPageShell from '../components/ConcordPageShell.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const name = ref('')
const email = ref('')
const password = ref('')
const password_confirmation = ref('')
const loading = ref(false)
const error = ref('')

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await auth.register({ name: name.value, email: email.value, password: password.value, password_confirmation: password_confirmation.value })
    router.push('/agreements')
  } catch (e) {
    error.value = Object.values(e.response?.data?.errors || {}).flat().join(' ') || 'Не удалось создать аккаунт. Проверьте имя, email и пароль.'
    await nextTick()
    document.getElementById('register-error')?.focus()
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
