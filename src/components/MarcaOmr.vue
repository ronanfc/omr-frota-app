<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    tamanho?: number
  }>(),
  { tamanho: 32 },
)

const base = import.meta.env.BASE_URL
const escuro = ref(
  typeof document !== 'undefined' &&
    document.documentElement.dataset.theme === 'dark',
)

let observador: MutationObserver | null = null

function lerTema(): void {
  if (typeof document !== 'undefined') {
    escuro.value = document.documentElement.dataset.theme === 'dark'
  }
}

onMounted(() => {
  lerTema()

  if (typeof MutationObserver !== 'undefined') {
    observador = new MutationObserver(lerTema)
    observador.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
  }
})

onBeforeUnmount(() => {
  observador?.disconnect()
  observador = null
})

const arquivo = computed(() =>
  escuro.value ? 'omr-logo-clara' : 'omr-logo-escura',
)

const logo = computed(() => `${base}brand/${arquivo.value}-360.webp`)

const logoSet = computed(() =>
  [180, 360, 480]
    .map((largura) => `${base}brand/${arquivo.value}-${largura}.webp ${largura}w`)
    .join(', '),
)

const largura = computed(() => Math.round((props.tamanho * 480) / 154))
</script>

<template>
  <span
    class="marca-app"
    role="img"
    aria-label="OMR Construções — Frota"
    :style="{ '--marca-tamanho': `${tamanho}px` }"
  >
    <img
      class="marca-logo"
      :src="logo"
      :srcset="logoSet"
      :sizes="`${largura}px`"
      :width="largura"
      :height="tamanho"
      alt=""
      aria-hidden="true"
      fetchpriority="high"
    />
    <span class="marca-frota" aria-hidden="true">Frota</span>
  </span>
</template>
