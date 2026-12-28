<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { listMyRecordsPage } from '../api'
import Avatar from '../components/Avatar.vue'
import CloseRecord from '../components/CloseRecord.vue'
import RecordDetail from '../components/RecordDetail.vue'
import { dataBr, dataHoraBr, rotuloOrigem, rotuloSituacao } from '../constants'
import {
  codigoEquipamento,
  mergeDashboard,
  rotuloAtualizacao,
  rotuloSincronizacao,
} from '../dashboard'
import { formatarHorimetro } from '../hourMeter'
import {
  ensureLocalRecord,
  listPendingForUser,
  listRecordsForUser,
  reconcileServerRecords,
} from '../queue'
import { getDashboardCache, saveDashboardCache } from '../settings'
import type {
  OperationRecord,
  QueuedRecord,
  RecordDetailData,
  User,
} from '../types'

const props = defineProps<{
  user: User
  online: boolean
  refreshKey?: number
  syncing?: boolean
}>()

const emit = defineEmits<{
  goNew: []
  pendingChange: [quantidade: number]
  sync: []
}>()

const registros = ref<OperationRecord[]>([])
const locais = ref<Map<string, QueuedRecord>>(new Map())
const pendentes = ref(0)
const atualizadoEm = ref<string | null>(null)
const carregando = ref(true)
const erro = ref<string | null>(null)
const registroEncerrando = ref<QueuedRecord | null>(null)
const registroDetalhe = ref<RecordDetailData | null>(null)

const primeiroNome = computed(
  () => String(props.user.name ?? '').trim().split(/\s+/)[0] || 'operador',
)

function horaCurta(iso: string | null): string {
  if (!iso) {
    return ''
  }

  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function registroLocal(registro: OperationRecord): QueuedRecord | null {
  return locais.value.get(registro.client_uuid) ?? null
}

function estado(registro: OperationRecord): { texto: string; classe: string } {
  return registro.closed_on
    ? { texto: 'Encerrado', classe: 'chip-ok' }
    : { texto: 'Aberto', classe: 'chip-aberto' }
}

function estadoSync(registro: OperationRecord): { texto: string; classe: string } {
  const local = registroLocal(registro)

  if (local?.close_sync_status === 'error') {
    return { texto: 'Erro no encerramento', classe: 'chip-erro' }
  }

  if (local?.sync_status === 'error') {
    return { texto: 'Erro no envio', classe: 'chip-erro' }
  }

  const pendente =
    local !== null
      ? local.sync_status !== 'synced' ||
        (Boolean(local.closed_on) && local.close_sync_status !== 'synced')
      : registro.sync_status !== undefined && registro.sync_status !== 'synced'

  return pendente
    ? { texto: 'Pendente', classe: 'chip-pendente' }
    : { texto: 'Enviado', classe: 'chip-ok' }
}

async function abrirEncerramento(registro: OperationRecord): Promise<void> {
  if (registro.closed_on) {
    return
  }

  erro.value = null

  try {
    // O registro pode ter vindo do servidor (aberto em outro aparelho ou
    // depois de reinstalar o PWA). Garante a cópia local para enfileirar o
    // encerramento e sincronizar depois.
    const local = await ensureLocalRecord(registro, props.user.id)

    if (!local.closed_on) {
      registroEncerrando.value = local
    }
  } catch (falha) {
    erro.value =
      falha instanceof Error
        ? falha.message
        : 'Não foi possível preparar o encerramento.'
  }
}

async function aoEncerrar(): Promise<void> {
  registroEncerrando.value = null
  await carregar({ mostrarCarregando: false })
  emit('sync')
}

async function carregar({ mostrarCarregando = true } = {}): Promise<void> {
  if (mostrarCarregando) {
    carregando.value = true
  }

  erro.value = null

  const [cache, fila, listaLocal] = await Promise.all([
    getDashboardCache(props.user.id),
    listPendingForUser(props.user.id),
    listRecordsForUser(props.user.id),
  ])

  locais.value = new Map(
    listaLocal.map((registro) => [registro.client_uuid, registro]),
  )
  pendentes.value = fila.length
  emit('pendingChange', fila.length)
  atualizadoEm.value = cache?.cached_at ?? null
  registros.value = mergeDashboard({
    cached: cache?.records ?? [],
    pending: fila,
    userId: props.user.id,
  })

  if (!props.online) {
    carregando.value = false
    return
  }

  try {
    const pagina = await listMyRecordsPage({ page: 1, perPage: 5 })
    const doServidor = pagina.items
    await reconcileServerRecords(doServidor, props.user.id, {
      ultimaPagina: pagina.lastPage <= 1,
    })

    const [filaAtualizada, locaisAtualizados] = await Promise.all([
      listPendingForUser(props.user.id),
      listRecordsForUser(props.user.id),
    ])

    locais.value = new Map(
      locaisAtualizados.map((registro) => [registro.client_uuid, registro]),
    )
    pendentes.value = filaAtualizada.length
    emit('pendingChange', filaAtualizada.length)

    const entrada = await saveDashboardCache(props.user.id, doServidor)

    atualizadoEm.value = entrada.cached_at
    registros.value = mergeDashboard({
      cached: doServidor,
      pending: filaAtualizada,
      userId: props.user.id,
    })
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status !== 401) {
      erro.value =
        falha instanceof Error
          ? falha.message
          : 'Não foi possível atualizar a lista agora.'
    }
  } finally {
    carregando.value = false
  }
}

watch(
  () => [props.user.id, props.online, props.refreshKey] as const,
  () => carregar(),
  { immediate: true },
)
</script>

<template>
  <section class="tela tela-dashboard">
    <header class="saudacao">
      <Avatar :user="user" :size="54" />
      <div class="saudacao-texto">
        <p class="rotulo">Olá,</p>
        <h1>{{ primeiroNome }}</h1>
        <button
          v-if="pendentes > 0"
          type="button"
          class="botao-sincronizar"
          :disabled="!online || syncing"
          @click="emit('sync')"
        >
          {{ rotuloSincronizacao(pendentes, syncing) }}
        </button>
        <p v-else class="selo selo-ok">Tudo sincronizado</p>
      </div>
    </header>

    <p v-if="!online" class="aviso aviso-offline">
      Sem conexão. Mostrando a última lista guardada no aparelho.
    </p>

    <div v-if="erro" class="aviso aviso-erro" role="alert">
      <span>{{ erro }}</span>
      <button
        type="button"
        class="link-botao"
        @click="carregar({ mostrarCarregando: false })"
      >
        Tentar de novo
      </button>
    </div>

    <button
      type="button"
      class="botao botao-primario botao-largo"
      @click="emit('goNew')"
    >
      + Novo registro
    </button>

    <div class="secao-cabecalho">
      <h2>Últimos registros</h2>
      <button
        type="button"
        class="link-botao botao-atualizar"
        :disabled="carregando"
        :aria-busy="carregando"
        @click="carregar()"
      >
        <span v-if="carregando" class="spinner" aria-hidden="true"></span>
        {{ rotuloAtualizacao(carregando) }}
      </button>
    </div>

    <p v-if="atualizadoEm" class="dica">
      Atualizado em {{ horaCurta(atualizadoEm) }}
    </p>

    <div v-if="registros.length === 0 && !carregando" class="vazio">
      <p>Nenhum registro ainda.</p>
      <button type="button" class="link-botao" @click="emit('goNew')">
        Lançar o primeiro registro
      </button>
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
          <span class="chip" :class="estadoSync(registro).classe">
            {{ estadoSync(registro).texto }}
          </span>
        </div>

        <p class="item-situacao">{{ rotuloSituacao(registro.status) }}</p>

        <p class="item-detalhe">
          {{ dataHoraBr(registro) }}
          · {{ formatarHorimetro(registro.hour_meter) }} h
          · {{ rotuloOrigem(registro.hour_meter_source) }}
        </p>

        <p v-if="registro.closed_on" class="item-detalhe">
          Encerrado em {{ dataBr(registro.closed_on) }} {{ registro.closed_at }}
          · {{ formatarHorimetro(registro.closing_hour_meter) }} h
          · {{ rotuloOrigem(registro.closing_hour_meter_source) }}
        </p>

        <p v-if="registro.cache_warning" class="mensagem-aviso">
          {{ registro.cache_warning }}
        </p>

        <p
          v-if="registroLocal(registro)?.last_error"
          class="item-erro"
        >
          {{ registroLocal(registro)?.last_error }}
        </p>

        <p
          v-if="registroLocal(registro)?.close_last_error"
          class="item-erro"
        >
          {{ registroLocal(registro)?.close_last_error }}
        </p>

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
