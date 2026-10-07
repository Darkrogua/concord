<template>
  <a class="concord-skip" href="#concord-main">К содержанию</a>
  <Toast />
  <ConfirmDialog />
  <router-view />
</template>

<script setup>
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
</script>
