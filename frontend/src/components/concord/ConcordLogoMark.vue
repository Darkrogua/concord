<template>
  <svg
    class="concord-logo-mark"
    :class="`concord-logo-mark--${size}`"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.25" stroke="currentColor" stroke-width="1.5" />
    <path
      d="M8.2 12.2 10.8 14.8 15.8 9.4"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script setup>
defineProps({
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value),
  },
})
</script>
