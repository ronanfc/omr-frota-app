<script setup lang="ts">
import { computed, ref } from 'vue'
import { parseLitros, type RespostaAbastecimentoModal } from '../abastecimento'

const props = withDefaults(
  defineProps<{
    contexto?: 'abertura' | 'encerramento'
    confirmarRotulo?: string
    processando?: boolean
  }>(),
  {
    contexto: 'abertura',
    confirmarRotulo: 'Confirmar',
    processando: false,
  },
)

const emit = defineEmits<{
  confirmar: [dados: RespostaAbastecimentoModal]
  cancelar: []
}>()

const resposta = ref<boolean | null>(null)
const litros = ref('')

const litrosConvertidos = computed(() => parseLitros(litros.value))
const litrosInvalidos = computed(
  () => resposta.value === true && litrosConvertidos.value === undefined,
)
const podeConfirmar = computed(
  () =>
    resposta.value !== null &&
    !litrosInvalidos.value &&
    !props.processando,
)

const contextoRotulo = computed(() =>
  props.contexto === 'encerramento' ? 'Encerramento do registro' : 'Abertura do registro',
)

function escolher(valor: boolean): void {
  resposta.value = valor

  if (!valor) {
    litros.value = ''
  }
}

function confirmar(): void {
  if (!podeConfirmar.value || resposta.value === null) {
    return
  }

  emit('confirmar', {
    needsRefueling: resposta.value,
    fuelLiters: resposta.value
      ? (litrosConvertidos.value as number | null)
      : null,
  })
}
</script>

<template>
  <Teleport to="body">
    <div
      class="modal-fundo modal-fundo-abastecimento"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="abastecimento-titulo"
      aria-describedby="abastecimento-descricao"
    >
      <div class="modal-caixa modal-caixa-abastecimento">
        <p class="abastecimento-contexto">{{ contextoRotulo }}</p>
        <h2 id="abastecimento-titulo" class="abastecimento-titulo">
          Necessita de abastecimento?
        </h2>
        <p id="abastecimento-descricao" class="dica abastecimento-dica">
          Escolha Sim ou Não para continuar.
        </p>

        <div class="abastecimento-opcoes" role="group" aria-label="Necessita de abastecimento?">
          <button
            type="button"
            class="abastecimento-opcao"
            :class="{ ativa: resposta === true }"
            :aria-pressed="resposta === true"
            :disabled="processando"
            autofocus
            @click="escolher(true)"
          >
            Sim
          </button>
          <button
            type="button"
            class="abastecimento-opcao"
            :class="{ ativa: resposta === false }"
            :aria-pressed="resposta === false"
            :disabled="processando"
            @click="escolher(false)"
          >
            Não
          </button>
        </div>

        <label v-if="resposta === true" class="campo abastecimento-litros">
          <span>Abastecimento (litros)</span>
          <input
            v-model="litros"
            type="number"
            inputmode="decimal"
            step="0.01"
            min="0"
            placeholder="Ex.: 10,5"
          />
        </label>

        <p v-if="litrosInvalidos" class="mensagem-erro" role="alert">
          Informe uma quantidade de litros válida.
        </p>

        <div class="abastecimento-acoes">
          <button
            type="button"
            class="botao botao-secundario"
            :disabled="processando"
            @click="emit('cancelar')"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="botao botao-primario abastecimento-confirmar"
            :disabled="!podeConfirmar"
            @click="confirmar"
          >
            {{ processando ? 'Salvando…' : confirmarRotulo }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-fundo.modal-fundo-abastecimento {
  z-index: 120;
  background: rgb(15 23 42 / 72%);
}

.modal-caixa-abastecimento {
  max-width: 26rem;
  padding: 1.5rem 1.25rem;
  text-align: center;
}

.abastecimento-contexto {
  margin: 0 0 0.35rem;
  color: var(--texto-suave);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.abastecimento-titulo {
  margin: 0;
  font-size: 1.5rem;
  line-height: 1.2;
}

.abastecimento-dica {
  margin: 0.5rem 0 1rem;
}

.abastecimento-opcoes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.abastecimento-opcao {
  min-height: 4rem;
  border: 2px solid var(--borda);
  border-radius: 0.9rem;
  background: var(--superficie-2, #f1f5f9);
  color: var(--texto);
  font-size: 1.35rem;
  font-weight: 800;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease,
    color 0.15s ease;
}

.abastecimento-opcao.ativa {
  border-color: var(--acento);
  background: var(--acento);
  color: #fff;
}

.abastecimento-opcao:focus-visible {
  outline: 2px solid var(--acento-texto);
  outline-offset: 2px;
}

.abastecimento-litros {
  margin-top: 1rem;
  text-align: left;
}

.abastecimento-acoes {
  display: flex;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.abastecimento-acoes .botao {
  flex: 1;
  min-height: 2.9rem;
}

.abastecimento-confirmar {
  font-weight: 700;
}
</style>
