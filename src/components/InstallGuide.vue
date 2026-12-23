<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  copiarTexto,
  guiaInstalacao,
  linkAbrirNoSafari,
  type AmbienteInstalacao,
} from '../install'

const props = defineProps<{
  ambiente: AmbienteInstalacao
  url: string
}>()

const emit = defineEmits<{
  close: []
}>()

const guia = computed(() => guiaInstalacao(props.ambiente))
const copiado = ref(false)
const falhaCopia = ref(false)
const campoLink = ref<HTMLInputElement | null>(null)
let tempoCopiado = 0

async function copiarLink(): Promise<boolean> {
  const ok = await copiarTexto(props.url)

  falhaCopia.value = !ok

  if (ok) {
    copiado.value = true
    window.clearTimeout(tempoCopiado)
    tempoCopiado = window.setTimeout(() => {
      copiado.value = false
    }, 2500)
  } else {
    campoLink.value?.focus()
    campoLink.value?.select()
  }

  return ok
}

async function abrirNoSafari(): Promise<void> {
  await copiarLink()

  const link = linkAbrirNoSafari(props.url)

  if (!link || typeof window === 'undefined') {
    return
  }

  try {
    window.location.assign(link)
  } catch {
    // Se o iOS bloquear, o link já foi copiado e os passos continuam na tela.
  }
}

function fecharComEscape(evento: KeyboardEvent): void {
  if (evento.key === 'Escape') {
    evento.preventDefault()
    emit('close')
  }
}

onMounted(() => {
  document.addEventListener('keydown', fecharComEscape)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', fecharComEscape)
  window.clearTimeout(tempoCopiado)
})
</script>

<template>
  <div
    class="modal-fundo"
    role="dialog"
    aria-modal="true"
    aria-labelledby="guia-instalacao-titulo"
    @click.self="emit('close')"
  >
    <div class="modal-caixa modal-caixa-instalar" role="document">
      <div class="modal-corpo-instalar">
        <header class="modal-topo">
          <div>
            <h2 id="guia-instalacao-titulo">{{ guia.titulo }}</h2>
            <p class="dica">{{ guia.resumo }}</p>
          </div>
          <button
            type="button"
            class="link-botao"
            aria-label="Fechar guia de instalação"
            @click="emit('close')"
          >
            ✕
          </button>
        </header>

        <p v-if="!ambiente.seguro" class="mensagem-aviso">
          Para instalar o app e usar a câmera no celular, acesse esta página
          por HTTPS.
        </p>

        <ol class="passo-lista">
          <li
            v-for="(passo, indice) in guia.passos"
            :key="indice"
            class="passo-item"
          >
            <span class="passo-numero" aria-hidden="true">{{ indice + 1 }}</span>
            <span class="passo-texto">{{ passo.texto }}</span>

            <svg
              v-if="passo.icone === 'share'"
              class="passo-icone"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 14V4" />
              <path d="M8.5 7.5 12 4l3.5 3.5" />
              <path d="M8 11H6a2 2 0 0 0-2 2v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a2 2 0 0 0-2-2h-2" />
            </svg>

            <svg
              v-else-if="passo.icone === 'add'"
              class="passo-icone"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="4" y="4" width="16" height="16" rx="3" />
              <path d="M12 8v8M8 12h8" />
            </svg>

            <svg
              v-else-if="passo.icone === 'menu'"
              class="passo-icone"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <circle cx="12" cy="5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="19" r="1.8" />
            </svg>

            <svg
              v-else-if="passo.icone === 'safari'"
              class="passo-icone"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
            </svg>

            <svg
              v-else-if="passo.icone === 'copy'"
              class="passo-icone"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>

            <svg
              v-else
              class="passo-icone"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="12" rx="2" />
              <path d="M8 20h8M12 16v4" />
              <path d="M12 7v5M9.8 9.8 12 12l2.2-2.2" />
            </svg>
          </li>
        </ol>

        <p v-if="falhaCopia" class="mensagem-aviso" role="alert">
          Não foi possível copiar sozinho. Toque no endereço abaixo e use
          Copiar.
        </p>

        <div v-if="guia.mostrarLink" class="link-caixa">
          <label for="guia-link-app">Endereço do app</label>
          <input
            id="guia-link-app"
            ref="campoLink"
            :value="url"
            type="url"
            readonly
            @focus="($event.target as HTMLInputElement).select()"
          />
        </div>
      </div>

      <footer class="modal-rodape-instalar">
        <button
          v-if="guia.acoes.includes('copiar')"
          type="button"
          class="botao botao-secundario"
          @click="copiarLink()"
        >
          {{ copiado ? 'Link copiado!' : 'Copiar link' }}
        </button>

        <button
          v-if="guia.acoes.includes('safari')"
          type="button"
          class="botao botao-primario"
          @click="abrirNoSafari()"
        >
          Abrir no Safari
        </button>

        <button
          v-if="guia.acoes.length === 0"
          type="button"
          class="botao botao-primario"
          @click="emit('close')"
        >
          Entendi
        </button>

        <button
          v-if="guia.acoes.length > 0"
          type="button"
          class="botao botao-secundario"
          @click="emit('close')"
        >
          Fechar
        </button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.modal-caixa-instalar {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}

.modal-corpo-instalar {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 1.25rem;
}

.modal-rodape-instalar {
  flex: none;
  display: grid;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid var(--borda);
  background: var(--superficie);
}

.modal-rodape-instalar .botao {
  width: 100%;
}

.passo-lista {
  display: grid;
  gap: 0.75rem;
  margin: 0.75rem 0 0;
  padding: 0;
  list-style: none;
}

.passo-item {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.7rem 0.8rem;
  border: 1px solid var(--borda);
  border-radius: 0.75rem;
  background: var(--superficie-2, #f1f5f9);
  font-size: 0.92rem;
  line-height: 1.4;
}

.passo-numero {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.45rem;
  height: 1.45rem;
  border-radius: 999px;
  background: var(--acento);
  color: var(--texto-sobre-acento, #fff);
  font-size: 0.8rem;
  font-weight: 700;
}

.passo-texto {
  flex: 1;
  min-width: 0;
}

.passo-icone {
  flex: none;
  color: var(--acento-texto);
  margin-top: 0.05rem;
}

.link-caixa {
  display: grid;
  gap: 0.35rem;
  margin-top: 1rem;
}

.link-caixa label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--texto-suave, #64748b);
}

.link-caixa input {
  width: 100%;
  padding: 0.6rem 0.7rem;
  border: 1px solid var(--borda);
  border-radius: 0.5rem;
  background: var(--superficie-2, #f1f5f9);
  color: var(--texto);
  font-size: 0.85rem;
}

.modal-rodape-instalar {
  grid-template-columns: 1fr;
}

@media (min-width: 420px) {
  .modal-rodape-instalar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .modal-rodape-instalar .botao:only-child {
    grid-column: 1 / -1;
  }
}
</style>
