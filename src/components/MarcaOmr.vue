<script setup lang="ts">
import logoClara from '../assets/brand/omr-logo-clara.png'
import logoEscura from '../assets/brand/omr-logo-escura.png'

withDefaults(
  defineProps<{
    tamanho?: number
  }>(),
  { tamanho: 32 },
)
</script>

<template>
  <span
    class="marca-app"
    role="img"
    aria-label="OMR Construções — Frota"
    :style="{ '--marca-tamanho': `${tamanho}px` }"
  >
    <img
      class="marca-logo marca-logo-escura"
      :src="logoEscura"
      alt=""
      aria-hidden="true"
    />
    <img
      class="marca-logo marca-logo-clara"
      :src="logoClara"
      alt=""
      aria-hidden="true"
    />
    <span class="marca-frota" aria-hidden="true">Frota</span>
  </span>
</template>
