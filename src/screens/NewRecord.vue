<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ocrHourMeter } from '../api'
import { compressImage } from '../avatar'
import { avisoHorimetroMenor } from '../cacheWarning'
import type { RespostaAbastecimentoModal } from '../abastecimento'
import CloseRecord from '../components/CloseRecord.vue'
import PerguntaAbastecimentoModal from '../components/PerguntaAbastecimentoModal.vue'
import QrScanner from '../components/QrScanner.vue'
import {
  MOTIVOS_PARADA,
  SITUACOES,
  dataBr,
  dataDeHoje,
  exigeDadosDeParada,
  horaAgora,
} from '../constants'
import {
  getEquipmentsCachedAt,
  loadEquipments,
  updateCachedEquipmentHourMeter,
} from '../equipments'
import {
  encontrarRegistroAberto,
  resolveEquipmentScan,
  type EquipmentScanResult,
} from '../equipmentScan'
import {
  formatarHorimetro,
  leituraMenorQue,
  parseHourMeter,
} from '../hourMeter'
import { montarAbertura, validarAbertura } from '../newRecord'
import {
  enqueueRecord,
  listRecordsForUser,
  setCacheWarning,
} from '../queue'
import { mostrarToast } from '../toast'
import type {
  Equipment,
  OperationStatus,
  PhotoSource,
  QueuedRecord,
  User,
} from '../types'

const props = defineProps<{
  user: User
  online: boolean
}>()

const emit = defineEmits<{
  saved: []
  goHome: []
}>()

type Etapa =
  | 'scanner'
  | 'lendo'
  | 'formulario'
  | 'manual'
  | 'nao_encontrado'
  | 'aberto'

interface Formulario {
  equipment_id: string
  recorded_on: string
  recorded_at: string
  hour_meter: string
  status: string
  stop_started_on: string
  stop_started_at: string
  stop_reason: string
  return_forecast_at: string
  location: string
  notes: string
}

function estadoInicial(): Formulario {
  return {
    equipment_id: '',
    recorded_on: dataDeHoje(),
    recorded_at: horaAgora(),
    hour_meter: '',
    status: 'em_operacao',
    stop_started_on: dataDeHoje(),
    stop_started_at: horaAgora(),
    stop_reason: '',
    return_forecast_at: '',
    location: '',
    notes: '',
  }
}

const etapa = ref<Etapa>('scanner')
const scannerAberto = ref(false)
const equipamentoTravado = ref<Equipment | null>(null)
const equipamentos = ref<Equipment[]>([])
const equipmentsCachedAt = ref<string | null>(null)
const registroAberto = ref<QueuedRecord | null>(null)
const fechando = ref<QueuedRecord | null>(null)
const resultadoScan = ref<EquipmentScanResult | null>(null)
const erroScan = ref<string | null>(null)
const erro = ref<string | null>(null)
const salvando = ref(false)
const perguntaAbastecimento = ref(false)

const campos = reactive<Formulario>(estadoInicial())

const fotoEquipamento = ref<File | null>(null)
const fotoEquipamentoUrl = ref<string | null>(null)
const fotoVisor = ref<File | null>(null)
const fotoVisorUrl = ref<string | null>(null)
const fotoVisorComprimida = ref<Blob | null>(null)
const origemHorimetro = ref<PhotoSource>('manual')
const lendoVisor = ref(false)
const mensagemVisor = ref<string | null>(null)

// Cada leitura de OCR recebe um número; digitar ou trocar a foto invalida
// a resposta antiga para ela não sobrescrever o valor digitado à mão.
let leituraOcr = 0

const precisaParada = computed(() =>
  exigeDadosDeParada(campos.status as OperationStatus),
)

const equipamento = computed(
  () =>
    equipamentoTravado.value ??
    equipamentos.value.find(
      (item) => String(item.id) === String(campos.equipment_id),
    ) ??
    null,
)

const travado = computed(() => Boolean(equipamentoTravado.value))

const avisoHorimetro = computed(() =>
  equipamento.value
    ? leituraMenorQue(
        parseHourMeter(campos.hour_meter),
        equipamento.value.current_hour_meter,
      )
    : false,
)

const dataDoCache = computed(() =>
  equipmentsCachedAt.value ? dataBr(equipmentsCachedAt.value) : '',
)

function atualizarLeituraEquipamento(
  equipmentId: number,
  hourMeter: number,
): void {
  const daLista = equipamentos.value.find((item) => item.id === equipmentId)

  if (daLista && hourMeter > daLista.current_hour_meter) {
    daLista.current_hour_meter = hourMeter
  }

  const travado = equipamentoTravado.value

  if (
    travado &&
    travado.id === equipmentId &&
    hourMeter > travado.current_hour_meter
  ) {
    equipamentoTravado.value = {
      ...travado,
      current_hour_meter: hourMeter,
    }
  }
}

const mensagemNaoEncontrado = computed(() => {
  if (resultadoScan.value?.status === 'nao_encontrado_offline') {
    return 'Não encontramos este equipamento na lista salva no aparelho. Conecte-se à internet para atualizar a lista e tente de novo.'
  }

  return 'Não encontramos este equipamento na lista atualizada.'
})

async function carregarEquipamentos(): Promise<void> {
  try {
    equipamentos.value = await loadEquipments({ online: props.online })
    equipmentsCachedAt.value = await getEquipmentsCachedAt()
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status !== 401) {
      erro.value = 'Não foi possível carregar a lista de equipamentos.'
    }
  }
}

watch(
  () => props.online,
  () => carregarEquipamentos(),
  { immediate: true },
)

watch(fotoEquipamento, (arquivo) => {
  if (fotoEquipamentoUrl.value) {
    URL.revokeObjectURL(fotoEquipamentoUrl.value)
    fotoEquipamentoUrl.value = null
  }

  if (arquivo) {
    fotoEquipamentoUrl.value = URL.createObjectURL(arquivo)
  }
})

onBeforeUnmount(() => {
  if (fotoEquipamentoUrl.value) {
    URL.revokeObjectURL(fotoEquipamentoUrl.value)
  }

  if (fotoVisorUrl.value) {
    URL.revokeObjectURL(fotoVisorUrl.value)
  }
})

function iniciarScan(): void {
  erroScan.value = null
  scannerAberto.value = true
  etapa.value = 'scanner'
}

function aoErroScan(mensagem: string): void {
  scannerAberto.value = false
  erroScan.value = mensagem
  etapa.value = 'scanner'
}

async function aoEscanear(payload: string): Promise<void> {
  scannerAberto.value = false
  erroScan.value = null
  etapa.value = 'lendo'

  try {
    const resultado = await resolveEquipmentScan(payload, {
      online: props.online,
    })

    resultadoScan.value = resultado

    if (resultado.status === 'achado' && resultado.equipment) {
      equipamentoTravado.value = resultado.equipment
      campos.equipment_id = String(resultado.equipment.id)

      const registros = await listRecordsForUser(props.user.id)
      const aberto = encontrarRegistroAberto(registros, resultado.equipment.id)

      if (aberto) {
        registroAberto.value = aberto
        etapa.value = 'aberto'
      } else {
        etapa.value = 'formulario'
      }

      return
    }

    etapa.value = 'nao_encontrado'
  } catch (falha) {
    if ((falha as { status?: number })?.status === 401) {
      return
    }

    erroScan.value =
      falha instanceof Error
        ? falha.message
        : 'Não foi possível ler o QR agora.'
    etapa.value = 'nao_encontrado'
  }
}

function continuarManual(): void {
  equipamentoTravado.value = null
  campos.equipment_id = ''
  erroScan.value = null
  etapa.value = 'manual'
}

function escanearOutro(): void {
  equipamentoTravado.value = null
  campos.equipment_id = ''
  registroAberto.value = null
  iniciarScan()
}

function abrirFechamento(): void {
  if (registroAberto.value) {
    fechando.value = registroAberto.value
  }
}

async function aoFecharRegistro(): Promise<void> {
  fechando.value = null
  registroAberto.value = null
  etapa.value = 'formulario'

  await carregarEquipamentos()

  const id = equipamentoTravado.value?.id

  if (id) {
    const atualizado = equipamentos.value.find((item) => item.id === id)

    if (atualizado) {
      equipamentoTravado.value = atualizado
    }
  }

  emit('saved')
}

function escolherFotoEquipamento(evento: Event): void {
  const input = evento.target as HTMLInputElement
  fotoEquipamento.value = input.files?.[0] ?? null
  input.value = ''
}

function removerFotoEquipamento(): void {
  fotoEquipamento.value = null
}

function removerFotoVisor(): void {
  if (fotoVisorUrl.value) {
    URL.revokeObjectURL(fotoVisorUrl.value)
    fotoVisorUrl.value = null
  }

  fotoVisor.value = null
  fotoVisorComprimida.value = null
  origemHorimetro.value = 'manual'
  mensagemVisor.value = null
  lendoVisor.value = false
  leituraOcr += 1
}

async function prepararFotoVisor(evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const arquivo = input.files?.[0] ?? null
  input.value = ''

  if (fotoVisorUrl.value) {
    URL.revokeObjectURL(fotoVisorUrl.value)
    fotoVisorUrl.value = null
  }

  fotoVisor.value = arquivo
  fotoVisorComprimida.value = null
  origemHorimetro.value = 'manual'
  mensagemVisor.value = null

  const pedido = ++leituraOcr

  if (!arquivo) {
    return
  }

  fotoVisorUrl.value = URL.createObjectURL(arquivo)

  try {
    fotoVisorComprimida.value = await compressImage(arquivo, {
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
      mensagemVisor.value =
        'Você está offline. A foto foi guardada; digite o valor do horímetro.'
    }

    return
  }

  lendoVisor.value = true
  mensagemVisor.value = 'Lendo o visor…'

  try {
    const resposta = await ocrHourMeter(fotoVisorComprimida.value)

    if (pedido !== leituraOcr) {
      return
    }

    if (resposta && Number.isFinite(resposta.hour_meter)) {
      campos.hour_meter = formatarHorimetro(resposta.hour_meter)
      origemHorimetro.value = 'ocr'
      mensagemVisor.value =
        'Valor lido automaticamente. Confira e corrija se precisar.'
    } else {
      mensagemVisor.value = 'Não foi possível ler o visor. Digite o valor.'
    }
  } catch {
    if (pedido === leituraOcr) {
      mensagemVisor.value = 'Não foi possível ler o visor. Digite o valor.'
    }
  } finally {
    if (pedido === leituraOcr) {
      lendoVisor.value = false
    }
  }
}

function digitarHorimetro(): void {
  origemHorimetro.value = 'manual'
  leituraOcr += 1

  if (lendoVisor.value) {
    lendoVisor.value = false
    mensagemVisor.value = 'Valor digitado manualmente. Confira a leitura.'
  }
}

function enviar(): void {
  erro.value = null

  if (salvando.value) {
    return
  }

  const validacao = validarAbertura({
    equipamento: equipamento.value,
    campos,
    precisaParada: precisaParada.value,
    fotoVisor: fotoVisorComprimida.value,
  })

  if (validacao) {
    erro.value = validacao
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
  await salvarAbertura(resposta)
}

async function salvarAbertura(
  resposta: RespostaAbastecimentoModal,
): Promise<void> {
  erro.value = null
  salvando.value = true

  try {
    let equipamentoBlob: Blob | null = null

    if (fotoEquipamento.value) {
      equipamentoBlob = await compressImage(fotoEquipamento.value, {
        maxSide: 1600,
        maxBytes: 10 * 1024 * 1024,
        quality: 0.8,
      })
    }

    const abertura = montarAbertura({
      user: props.user,
      equipamento: equipamento.value,
      campos,
      precisaParada: precisaParada.value,
      abastecimento: {
        needs_refueling: resposta.needsRefueling,
        fuel_liters: resposta.fuelLiters,
      },
      fotoEquipamento: equipamentoBlob,
      fotoVisor: fotoVisorComprimida.value,
      origemHorimetro: origemHorimetro.value,
      equipmentsCachedAt: equipmentsCachedAt.value,
    })

    if (!abertura.ok) {
      erro.value = abertura.erro
      return
    }

    const registro = await enqueueRecord(abertura.dados, {
      userId: props.user.id,
    })

    if (avisoHorimetro.value && equipamento.value) {
      try {
        await setCacheWarning(
          registro.client_uuid,
          avisoHorimetroMenor(
            abertura.dados.hour_meter,
            equipamento.value.current_hour_meter,
          ),
        )
      } catch {
        // O aviso é best-effort; o registro já está na fila.
      }
    }

    try {
      await updateCachedEquipmentHourMeter(
        abertura.dados.equipment_id,
        abertura.dados.hour_meter,
      )
    } catch {
      // O cache da lista é best-effort; o registro já foi salvo na fila.
    }

    atualizarLeituraEquipamento(
      abertura.dados.equipment_id,
      abertura.dados.hour_meter,
    )

    mostrarToast(
      `Registro de ${equipamento.value?.code ?? 'equipamento'} aberto no aparelho. Encerre quando terminar.`,
      {
        duracao: 7000,
        acao: {
          rotulo: 'Ver no início',
          executar: () => emit('goHome'),
        },
      },
    )

    Object.assign(campos, estadoInicial())
    fotoEquipamento.value = null
    removerFotoVisor()
    equipamentoTravado.value = null
    etapa.value = 'scanner'
    emit('saved')
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status !== 401) {
      erro.value =
        falha instanceof Error
          ? falha.message
          : 'Não foi possível salvar o registro.'
    }
  } finally {
    salvando.value = false
  }
}

function cancelar(): void {
  perguntaAbastecimento.value = false
  Object.assign(campos, estadoInicial())
  fotoEquipamento.value = null
  removerFotoVisor()
  equipamentoTravado.value = null
  registroAberto.value = null
  erro.value = null
  emit('goHome')
}
</script>

<template>
  <QrScanner
    v-if="scannerAberto"
    @scan="aoEscanear"
    @error="aoErroScan"
    @close="scannerAberto = false"
  />

  <CloseRecord
    v-if="fechando"
    :record="fechando"
    :online="online"
    @closed="aoFecharRegistro"
    @cancel="fechando = null"
  />

  <PerguntaAbastecimentoModal
    v-if="perguntaAbastecimento"
    contexto="abertura"
    confirmar-rotulo="Confirmar e abrir registro"
    @confirmar="confirmarAbastecimento"
    @cancelar="cancelarAbastecimento"
  />

  <section class="tela tela-novo">
    <p v-if="!online" class="aviso aviso-offline">
      Sem conexão. O registro será guardado no aparelho e enviado quando a
      internet voltar. A foto do visor fica guardada; digite o horímetro.
    </p>

    <template v-if="etapa === 'aberto' && registroAberto">
      <h1>Registro aberto</h1>
      <p class="dica">
        Você já tem um registro aberto para este equipamento. Encerre-o antes de
        abrir outro.
      </p>

      <div class="cartao ficha-maquina">
        <strong>{{ registroAberto.equipment_code }}</strong>
        <p class="dica">
          Aberto em {{ dataBr(registroAberto.recorded_on) }}
          {{ registroAberto.recorded_at }} · leitura
          {{ formatarHorimetro(registroAberto.hour_meter) }} h
        </p>
        <button type="button" class="botao botao-primario" @click="abrirFechamento">
          Encerrar registro
        </button>
      </div>

      <div class="linha-acao">
        <button type="button" class="botao botao-secundario" @click="cancelar">
          Cancelar
        </button>
      </div>
    </template>

    <template v-else-if="etapa === 'nao_encontrado'">
      <div class="nao-localizado">
        <h1>Equipamento não localizado</h1>
        <p>{{ mensagemNaoEncontrado }}</p>
        <div class="linha-acao">
          <button type="button" class="botao botao-secundario" @click="iniciarScan">
            Escanear de novo
          </button>
          <button type="button" class="botao botao-primario" @click="continuarManual">
            Criar manualmente
          </button>
        </div>
      </div>
    </template>

    <template v-else-if="etapa === 'scanner' || etapa === 'lendo'">
      <h1>Novo registro</h1>

      <div class="cartao ficha-maquina">
        <strong>Escaneie o QR da máquina</strong>
        <p class="dica">
          O código fica na etiqueta colada no equipamento e começa com
          OMR-FROTA:.
        </p>
        <p v-if="etapa === 'lendo'" class="dica">Lendo o QR…</p>
        <p v-if="erroScan" class="mensagem-erro" role="alert">{{ erroScan }}</p>
        <button type="button" class="botao botao-primario" @click="iniciarScan">
          Abrir câmera
        </button>
      </div>

      <button type="button" class="link-botao" @click="continuarManual">
        Não consigo ler o QR — continuar manualmente
      </button>
    </template>

    <template v-else>
      <h1>Novo registro</h1>

      <form class="formulario" @submit.prevent="enviar">
        <template v-if="travado && equipamento">
          <div class="cartao ficha-maquina">
            <div class="item-topo">
              <strong>{{ equipamento.short_code }} · {{ equipamento.code }}</strong>
              <button type="button" class="link-botao" @click="escanearOutro">
                Escanear outro
              </button>
            </div>
            <p class="dica">
              {{ equipamento.kind_label ?? equipamento.kind }}
              <template v-if="equipamento.model"> · {{ equipamento.model }}</template>
              <template v-if="equipamento.label"> · {{ equipamento.label }}</template>
            </p>
            <p class="dica">
              Última leitura: {{ formatarHorimetro(equipamento.current_hour_meter) }} h
              <template v-if="dataDoCache"> · lista de {{ dataDoCache }}</template>
            </p>
          </div>
        </template>

        <template v-else>
          <label class="campo">
            <span>Equipamento</span>
            <select v-model="campos.equipment_id" required>
              <option value="">Selecione…</option>
              <option v-for="item in equipamentos" :key="item.id" :value="item.id">
                {{ item.short_code ? `${item.short_code} · ` : '' }}{{ item.code }} ·
                {{ item.kind_label ?? item.kind
                }}{{ item.model ? ` · ${item.model}` : '' }}
              </option>
            </select>
            <small v-if="equipamentos.length === 0" class="dica">
              {{
                online
                  ? 'Carregando equipamentos…'
                  : 'Sem equipamentos em cache. Conecte para carregar a lista.'
              }}
            </small>
            <small v-if="equipamento" class="dica">
              Última leitura: {{ formatarHorimetro(equipamento.current_hour_meter) }} h
            </small>
          </label>
        </template>

        <div class="linha-campos">
          <label class="campo">
            <span>Data de abertura</span>
            <input v-model="campos.recorded_on" type="date" required />
          </label>

          <label class="campo">
            <span>Hora de abertura</span>
            <input v-model="campos.recorded_at" type="time" required />
          </label>
        </div>

        <div class="cartao bloco-horimetro">
          <strong>Horímetro de abertura</strong>

          <div class="campo">
            <span>Foto de close do visor</span>
            <div class="foto-upload" :class="{ 'com-foto': fotoVisorUrl }">
              <img
                v-if="fotoVisorUrl"
                class="foto-preview"
                :src="fotoVisorUrl"
                alt="Prévia do visor de abertura"
              />
              <div class="foto-upload-acoes">
                <label class="botao botao-secundario botao-arquivo acao-camera">
                  Tirar foto
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    @change="prepararFotoVisor"
                  />
                </label>
                <label class="botao botao-secundario botao-arquivo">
                  {{ fotoVisorUrl ? 'Trocar foto' : 'Escolher foto' }}
                  <input
                    type="file"
                    accept="image/*"
                    @change="prepararFotoVisor"
                  />
                </label>
                <button
                  v-if="fotoVisorUrl"
                  type="button"
                  class="link-botao"
                  @click="removerFotoVisor"
                >
                  Remover foto
                </button>
              </div>
            </div>
            <small v-if="lendoVisor" class="dica">Lendo o visor…</small>
            <small v-else-if="mensagemVisor" class="dica">{{ mensagemVisor }}</small>
          </div>

          <label class="campo">
            <span>Valor do horímetro</span>
            <input
              v-model="campos.hour_meter"
              type="number"
              inputmode="decimal"
              step="0.01"
              min="0"
              required
              @input="digitarHorimetro"
            />
            <small class="dica">
              Origem: {{ origemHorimetro === 'ocr' ? 'Lido automaticamente' : 'Digitado' }}
            </small>
          </label>

          <p v-if="avisoHorimetro" class="mensagem-aviso" role="status">
            O valor é menor que a última leitura conhecida
            ({{ formatarHorimetro(equipamento?.current_hour_meter) }} h). Confira
            se a leitura está certa.
          </p>
        </div>

        <label class="campo">
          <span>Situação</span>
          <select v-model="campos.status">
            <option v-for="item in SITUACOES" :key="item.valor" :value="item.valor">
              {{ item.rotulo }}
            </option>
          </select>
        </label>

        <fieldset v-if="precisaParada" class="grupo-parada">
          <legend>Dados da parada</legend>

          <div class="linha-campos">
            <label class="campo">
              <span>Início — data</span>
              <input v-model="campos.stop_started_on" type="date" required />
            </label>

            <label class="campo">
              <span>Início — hora</span>
              <input v-model="campos.stop_started_at" type="time" required />
            </label>
          </div>

          <label class="campo">
            <span>Motivo</span>
            <select v-model="campos.stop_reason" required>
              <option value="">Selecione…</option>
              <option
                v-for="item in MOTIVOS_PARADA"
                :key="item.valor"
                :value="item.valor"
              >
                {{ item.rotulo }}
              </option>
            </select>
          </label>

          <label class="campo">
            <span>Previsão de retorno (opcional)</span>
            <input v-model="campos.return_forecast_at" type="datetime-local" />
          </label>
        </fieldset>

        <label class="campo">
          <span>Local / obra</span>
          <input v-model="campos.location" type="text" />
        </label>

        <label class="campo">
          <span>Observações</span>
          <textarea v-model="campos.notes" rows="3" maxlength="5000" />
        </label>

        <div class="campo">
          <span>Foto do equipamento (opcional)</span>
          <div class="foto-upload" :class="{ 'com-foto': fotoEquipamentoUrl }">
            <img
              v-if="fotoEquipamentoUrl"
              class="foto-preview"
              :src="fotoEquipamentoUrl"
              alt="Prévia da foto do equipamento"
            />
            <div class="foto-upload-acoes">
              <label class="botao botao-secundario botao-arquivo acao-camera">
                Tirar foto
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  @change="escolherFotoEquipamento"
                />
              </label>
              <label class="botao botao-secundario botao-arquivo">
                {{ fotoEquipamento ? 'Trocar foto' : 'Escolher foto' }}
                <input
                  type="file"
                  accept="image/*"
                  @change="escolherFotoEquipamento"
                />
              </label>
              <button
                v-if="fotoEquipamento"
                type="button"
                class="link-botao"
                @click="removerFotoEquipamento"
              >
                Remover foto
              </button>
            </div>
          </div>
        </div>

        <p v-if="erro" class="mensagem-erro" role="alert">{{ erro }}</p>

        <div class="linha-acao">
          <button
            type="button"
            class="botao botao-secundario"
            :disabled="salvando"
            @click="cancelar"
          >
            Cancelar
          </button>
          <button
            class="botao botao-primario botao-entrar"
            type="submit"
            :disabled="salvando"
          >
            {{ salvando ? 'Salvando…' : 'Abrir registro' }}
          </button>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.nao-localizado {
  display: flex;
  min-height: 60vh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  text-align: center;
}

.nao-localizado h1 {
  margin: 0;
  font-size: 1.5rem;
}

.ficha-maquina {
  display: grid;
  gap: 0.75rem;
}

.bloco-horimetro {
  display: grid;
  gap: 0.75rem;
}
</style>
