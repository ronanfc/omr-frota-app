<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    tamanho?: number
    variante?: 'discreto' | 'login'
    rotulo?: string
  }>(),
  { tamanho: 34, variante: 'discreto', rotulo: 'Instalar aplicativo' },
)

const emit = defineEmits<{
  click: []
}>()

const tamanhoIcone = computed(() => Math.max(16, Math.round(props.tamanho * 0.53)))
</script>

<template>
  <button
    type="button"
    class="botao-instalar"
    :class="`botao-instalar-${variante}`"
    :style="{ width: `${tamanho}px`, height: `${tamanho}px` }"
    :title="rotulo"
    :aria-label="rotulo"
    @click="emit('click')"
  >
    <svg
      :width="tamanhoIcone"
      :height="tamanhoIcone"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="13" height="10" rx="1.6" />
      <path d="M7 18h5" />
      <path d="M16.5 8.5v6" />
      <path d="M13.9 12.1l2.6 2.6 2.6-2.6" />
    </svg>
  </button>
</template>
