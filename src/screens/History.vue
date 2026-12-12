<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { listMyRecords } from '../api'
import CloseRecord from '../components/CloseRecord.vue'
import RecordDetail from '../components/RecordDetail.vue'
import { dataBr, dataHoraBr, rotuloOrigem, rotuloSituacao } from '../constants'
import { downloadCsv } from '../csv'
import { codigoEquipamento } from '../dashboard'
import { formatarHorimetro } from '../hourMeter'
import {
  listPendingForUser,
  listRecordsForUser,
  reconcileServerRecords,
} from '../queue'
import type { QueuedRecord, RecordDetailData, User } from '../types'

const props = defineProps<{
  user: User
  online: boolean
  refreshKey?: number
  syncing?: boolean
}>()

const emit = defineEmits<{
  sync: []
}>()

const registros = ref<QueuedRecord[]>([])
const pendentes = ref(0)
const registroEncerrando = ref<QueuedRecord | null>(null)
const registroDetalhe = ref<RecordDetailData | null>(null)

const podeSincronizar = computed(() => props.online && !props.syncing)

async function carregar(): Promise<void> {
  if (props.online) {
    try {
      const doServidor = await listMyRecords(50)
      await reconcileServerRecords(doServidor, props.user.id)
    } catch (falha) {
      const status = (falha as { status?: number })?.status

      if (status === 401) {
        return
      }
    }
  }

  const [todos, fila] = await Promise.all([
    listRecordsForUser(props.user.id),
    listPendingForUser(props.user.id),
  ])

  registros.value = todos
  pendentes.value = fila.length
}

watch(
  () => [props.user.id, props.refreshKey, props.online] as const,
  () => carregar(),
  { immediate: true },
)

function etiqueta(registro: QueuedRecord): { texto: string; classe: string } {
  if (
    registro.close_sync_status === 'error' ||
    registro.sync_status === 'error'
  ) {
    return {
      texto:
        registro.close_sync_status === 'error'
          ? 'Erro no encerramento'
          : 'Erro no envio',
      classe: 'chip-erro',
    }
  }

  if (
    registro.sync_status !== 'synced' ||
    (registro.closed_on && registro.close_sync_status !== 'synced')
  ) {
    return { texto: 'Pendente', classe: 'chip-pendente' }
  }

  return { texto: 'Sincronizado', classe: 'chip-ok' }
}

function estado(registro: QueuedRecord): { texto: string; classe: string } {
  return registro.closed_on
    ? { texto: 'Encerrado', classe: 'chip-ok' }
    : { texto: 'Aberto', classe: 'chip-aberto' }
}

function abrirEncerramento(registro: QueuedRecord): void {
  if (!registro.closed_on) {
    registroEncerrando.value = registro
  }
}

async function aoEncerrar(): Promise<void> {
  registroEncerrando.value = null
  await carregar()
  emit('sync')
}

function exportar(): void {
  downloadCsv(registros.value, `frota-${props.user.id}.csv`, {
    userId: props.user.id,
  })
}
</script>

<template>
  <section class="tela tela-historico">
    <div class="secao-cabecalho">
      <h1>Histórico</h1>
      <button
        type="button"
        class="link-botao"
        :disabled="registros.length === 0"
        @click="exportar"
      >
        Exportar CSV
      </button>
    </div>

    <p class="dica">
      Registros da sua conta disponíveis neste aparelho, sincronizados e
      pendentes. O dashboard mostra os últimos cinco da conta.
    </p>

    <div v-if="pendentes > 0" class="aviso aviso-offline">
      <span>
        {{ pendentes }}
        {{ pendentes === 1 ? 'registro pendente' : 'registros pendentes' }} de
        envio.
      </span>
      <button
        type="button"
        class="link-botao"
        :disabled="!podeSincronizar"
        @click="emit('sync')"
      >
        {{ syncing ? 'Enviando…' : online ? 'Sincronizar' : 'Sem conexão' }}
      </button>
    </div>

    <div v-if="registros.length === 0" class="vazio">
      <p>Nenhum registro salvo neste aparelho.</p>
    </div>

    <ul v-else class="lista-registros">
      <li
        v-for="registro in registros"
        :key="registro.client_uuid"
        class="cartao item-registro"
      >
        <div class="item-topo">
          <strong>{{ codigoEquipamento(registro) }}</strong>
          <span class="chip" :class="estado(registro).classe">
            {{ estado(registro).texto }}
          </span>
          <span class="chip" :class="etiqueta(registro).classe">
            {{ etiqueta(registro).texto }}
          </span>
        </div>

        <p class="item-situacao">{{ rotuloSituacao(registro.status) }}</p>

        <p class="item-detalhe">
          Abertura: {{ dataHoraBr(registro) }}
          · {{ formatarHorimetro(registro.hour_meter) }} h
          · {{ rotuloOrigem(registro.hour_meter_source) }}
        </p>

        <p v-if="registro.closed_on" class="item-detalhe">
          Encerramento: {{ dataBr(registro.closed_on) }} {{ registro.closed_at }}
          · {{ formatarHorimetro(registro.closing_hour_meter) }} h
          · {{ rotuloOrigem(registro.closing_hour_meter_source) }}
        </p>

        <p v-if="registro.location" class="item-detalhe">{{ registro.location }}</p>

        <p v-if="registro.cache_warning" class="mensagem-aviso">
          {{ registro.cache_warning }}
        </p>

        <div
          v-if="registro.sync_status === 'error' && registro.last_error"
          class="item-erro-linha"
        >
          <p class="item-erro">{{ registro.last_error }}</p>
          <button
            type="button"
            class="link-botao"
            :disabled="!podeSincronizar"
            @click="emit('sync')"
          >
            Tentar novamente
          </button>
        </div>

        <div
          v-if="registro.close_sync_status === 'error' && registro.close_last_error"
          class="item-erro-linha"
        >
          <p class="item-erro">{{ registro.close_last_error }}</p>
          <button
            type="button"
            class="link-botao"
            :disabled="!podeSincronizar"
            @click="emit('sync')"
          >
            Tentar novamente
          </button>
        </div>

        <div class="item-acoes">
          <button
            v-if="!registro.closed_on"
            type="button"
            class="botao botao-secundario"
            @click="abrirEncerramento(registro)"
          >
            Encerrar registro
          </button>
          <button
            type="button"
            class="botao botao-secundario"
            @click="registroDetalhe = registro"
          >
            Ver detalhes
          </button>
        </div>
      </li>
    </ul>

    <CloseRecord
      v-if="registroEncerrando"
      :record="registroEncerrando"
      :online="online"
      @closed="aoEncerrar"
      @cancel="registroEncerrando = null"
    />

    <RecordDetail
      v-if="registroDetalhe"
      :record="registroDetalhe"
      @close="registroDetalhe = null"
    />
  </section>
</template>
