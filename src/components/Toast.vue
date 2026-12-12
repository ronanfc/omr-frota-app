<script setup lang="ts">
import { executarAcaoToast, fecharToast, toast } from '../toast'
</script>

<template>
  <Transition name="toast">
    <div
      v-if="toast"
      class="toast"
      :class="`toast-${toast.tipo}`"
      :role="toast.tipo === 'erro' ? 'alert' : 'status'"
      aria-live="polite"
    >
      <span class="toast-mensagem">{{ toast.mensagem }}</span>

      <button
        v-if="toast.acao"
        type="button"
        class="toast-acao"
        @click="executarAcaoToast"
      >
        {{ toast.acao.rotulo }}
      </button>

      <button
        type="button"
        class="toast-fechar"
        aria-label="Fechar aviso"
        @click="fecharToast"
      >
        ×
      </button>
    </div>
  </Transition>
</template>
