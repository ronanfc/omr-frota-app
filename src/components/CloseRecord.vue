<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ocrHourMeter } from '../api'
import type { RespostaAbastecimentoModal } from '../abastecimento'
import { compressImage } from '../avatar'
import { dataBr, dataDeHoje, horaAgora } from '../constants'
import { updateCachedEquipmentHourMeter } from '../equipments'
import PerguntaAbastecimentoModal from './PerguntaAbastecimentoModal.vue'
import {
  encerramentoMenorQueAbertura,
  formatarHorimetro,
  parseHourMeter,
} from '../hourMeter'
import { closeQueuedRecord } from '../queue'
import { mostrarToast } from '../toast'
import type { PhotoSource, QueuedRecord } from '../types'

const props = defineProps<{
  record: QueuedRecord
  online: boolean
}>()

const emit = defineEmits<{
  closed: []
  cancel: []
}>()

const agora = new Date()
const closedOn = dataDeHoje(agora)
const closedAt = horaAgora(agora)

const foto = ref<File | null>(null)
const fotoUrl = ref<string | null>(null)
const fotoComprimida = ref<Blob | null>(null)
const valor = ref('')
const origem = ref<PhotoSource>('manual')
const lendo = ref(false)
const salvando = ref(false)
const erro = ref<string | null>(null)
const mensagem = ref<string | null>(null)
const perguntaAbastecimento = ref(false)

// Invalida uma resposta de OCR antiga quando o operador digita ou troca a
// foto, para a leitura automática não sobrescrever o valor manual.
let leituraOcr = 0

const codigo = computed(
  () => props.record.equipment?.code ?? props.record.equipment_code ?? 'Equipamento',
)

const fechamentoMenor = computed(() => {
  const numero = parseHourMeter(valor.value)

  return encerramentoMenorQueAbertura(props.record.hour_meter, numero)
})

const podeEncerrar = computed(
  () =>
    Boolean(fotoComprimida.value) &&
    parseHourMeter(valor.value) !== null &&
    !fechamentoMenor.value &&
    !lendo.value &&
    !salvando.value,
)

function limparFoto(): void {
  if (fotoUrl.value) {
    URL.revokeObjectURL(fotoUrl.value)
    fotoUrl.value = null
  }
}

function removerFoto(): void {
  limparFoto()
  foto.value = null
  fotoComprimida.value = null
  valor.value = ''
  origem.value = 'manual'
  erro.value = null
  mensagem.value = null
  lendo.value = false
  leituraOcr += 1
}

async function escolherFoto(evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const arquivo = input.files?.[0] ?? null
  input.value = ''

  limparFoto()
  foto.value = arquivo
  fotoComprimida.value = null
  valor.value = ''
  origem.value = 'manual'
  erro.value = null
  mensagem.value = null

  const pedido = ++leituraOcr

  if (!arquivo) {
    return
  }

  fotoUrl.value = URL.createObjectURL(arquivo)

  try {
    fotoComprimida.value = await compressImage(arquivo, {
      maxSide: 1600,
      maxBytes: 10 * 1024 * 1024,
      quality: 0.85,
    })
  } catch {
    if (pedido === leituraOcr) {
      erro.value = 'Não foi possível preparar a foto do visor.'
    }

    return
  }

  if (!props.online) {
    if (pedido === leituraOcr) {
      mensagem.value =
        'Você está offline. A foto foi guardada; digite o valor do horímetro.'
    }

    return
  }

  lendo.value = true
  mensagem.value = 'Lendo o visor…'

  try {
    const resposta = await ocrHourMeter(fotoComprimida.value)

    if (pedido !== leituraOcr) {
      return
    }

    if (resposta && Number.isFinite(resposta.hour_meter)) {
      valor.value = formatarHorimetro(resposta.hour_meter)
      origem.value = 'ocr'
      mensagem.value =
        'Valor lido automaticamente. Confira e corrija se precisar.'
    } else {
      mensagem.value = 'Não foi possível ler o visor. Digite o valor.'
    }
  } catch {
    if (pedido === leituraOcr) {
      mensagem.value = 'Não foi possível ler o visor. Digite o valor.'
    }
  } finally {
    if (pedido === leituraOcr) {
      lendo.value = false
    }
  }
}

function digitarValor(): void {
  origem.value = 'manual'
  leituraOcr += 1

  if (lendo.value) {
    lendo.value = false
    mensagem.value = 'Valor digitado manualmente. Confira a leitura.'
  }
}

function confirmar(): void {
  erro.value = null

  if (!fotoComprimida.value) {
    erro.value = 'Anexe a foto do visor de encerramento.'
    return
  }

  const numero = parseHourMeter(valor.value)

  if (numero === null) {
    erro.value = 'Informe o valor do horímetro de encerramento.'
    return
  }

  if (encerramentoMenorQueAbertura(props.record.hour_meter, numero)) {
    erro.value =
      'O horímetro de encerramento não pode ser menor que o de abertura.'
    return
  }

  perguntaAbastecimento.value = true
}

function cancelarAbastecimento(): void {
  perguntaAbastecimento.value = false
}

async function confirmarAbastecimento(
  resposta: RespostaAbastecimentoModal,
): Promise<void> {
  perguntaAbastecimento.value = false
  await salvarEncerramento(resposta)
}

async function salvarEncerramento(
  resposta: RespostaAbastecimentoModal,
): Promise<void> {
  const numero = parseHourMeter(valor.value)

  if (numero === null || !fotoComprimida.value) {
    erro.value = 'Confira a foto e o horímetro de encerramento.'
    return
  }

  salvando.value = true

  try {
    const agora = new Date()
    const atualizado = await closeQueuedRecord(props.record.client_uuid, {
      closed_on: dataDeHoje(agora),
      closed_at: horaAgora(agora),
      closing_hour_meter: numero,
      closing_hour_meter_source: origem.value,
      closing_needs_refueling: resposta.needsRefueling,
      closing_fuel_liters: resposta.fuelLiters,
      closing_hour_meter_photo_blob: fotoComprimida.value,
    })

    if (!atualizado) {
      throw new Error('Este registro já foi encerrado.')
    }

    try {
      await updateCachedEquipmentHourMeter(props.record.equipment_id, numero)
    } catch {
      // O cache da lista é best-effort; o encerramento já foi gravado.
    }

    mostrarToast(`Registro de ${codigo.value} encerrado no aparelho.`, {
      tipo: 'sucesso',
    })
    emit('closed')
  } catch (falha) {
    erro.value =
      falha instanceof Error
        ? falha.message
        : 'Não foi possível encerrar o registro.'
  } finally {
    salvando.value = false
  }
}

onBeforeUnmount(limparFoto)
</script>

<template>
  <Teleport to="body">
  <div class="modal-fundo" role="dialog" aria-modal="true" aria-label="Encerrar registro">
    <div class="modal-caixa">
      <header class="modal-topo">
        <div>
          <h2>Encerrar registro</h2>
          <p class="dica">
            {{ codigo }} · {{ dataBr(record.recorded_on) }} {{ record.recorded_at }}
          </p>
        </div>
        <button type="button" class="link-botao" aria-label="Fechar" @click="emit('cancel')">
          ✕
        </button>
      </header>

      <p class="dica">
        Leitura de abertura:
        <strong>{{ formatarHorimetro(record.hour_meter) }} h</strong>
      </p>

      <p v-if="!online" class="aviso aviso-offline">
        Sem conexão. O encerramento fica guardado no aparelho e será enviado
        quando a internet voltar; digite o horímetro.
      </p>

      <div class="campo">
        <span>Foto do visor de encerramento</span>
        <div class="foto-upload" :class="{ 'com-foto': fotoUrl }">
          <img
            v-if="fotoUrl"
            class="foto-preview"
            :src="fotoUrl"
            alt="Prévia do visor de encerramento"
          />
          <div class="foto-upload-acoes">
            <label class="botao botao-secundario botao-arquivo acao-camera">
              Tirar foto
              <input
                type="file"
                accept="image/*"
                capture="environment"
                @change="escolherFoto"
              />
            </label>
            <label class="botao botao-secundario botao-arquivo">
              {{ fotoUrl ? 'Trocar foto' : 'Escolher foto' }}
              <input
                type="file"
                accept="image/*"
                @change="escolherFoto"
              />
            </label>
            <button
              v-if="fotoUrl"
              type="button"
              class="link-botao"
              @click="removerFoto"
            >
              Remover foto
            </button>
          </div>
        </div>
        <small v-if="lendo" class="dica">Lendo o visor…</small>
        <small v-else-if="mensagem" class="dica">{{ mensagem }}</small>
      </div>

      <label class="campo">
        <span>Horímetro de encerramento</span>
        <input
          v-model="valor"
          type="number"
          inputmode="decimal"
          step="0.01"
          min="0"
          @input="digitarValor"
        />
        <small class="dica">
          Origem: {{ origem === 'ocr' ? 'Lido automaticamente' : 'Digitado' }}
        </small>
      </label>

      <div class="linha-campos">
        <div class="campo">
          <span>Data de encerramento</span>
          <p class="valor-travado">{{ dataBr(closedOn) }}</p>
        </div>
        <div class="campo">
          <span>Hora de encerramento</span>
          <p class="valor-travado">{{ closedAt }}</p>
        </div>
      </div>

      <p class="dica">
        A data e a hora são capturadas no momento da confirmação.
      </p>

      <p v-if="fechamentoMenor" class="mensagem-aviso" role="status">
        O valor de encerramento é menor que o de abertura. Confira a leitura.
      </p>

      <p v-if="erro" class="mensagem-erro" role="alert">{{ erro }}</p>

      <div class="linha-acao">
        <button
          type="button"
          class="botao botao-secundario"
          :disabled="salvando"
          @click="emit('cancel')"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="botao botao-primario"
          :disabled="!podeEncerrar"
          @click="confirmar"
        >
          {{ salvando ? 'Encerrando…' : 'Encerrar registro' }}
        </button>
      </div>
    </div>
  </div>
  </Teleport>

  <PerguntaAbastecimentoModal
    v-if="perguntaAbastecimento"
    contexto="encerramento"
    confirmar-rotulo="Confirmar e encerrar registro"
    @confirmar="confirmarAbastecimento"
    @cancelar="cancelarAbastecimento"
  />
</template>

