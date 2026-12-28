<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { listMyRecordsPage } from '../api'
import CloseRecord from '../components/CloseRecord.vue'
import RecordDetail from '../components/RecordDetail.vue'
import { dataBr, dataHoraBr, rotuloOrigem, rotuloSituacao } from '../constants'
import { downloadCsv } from '../csv'
import { codigoEquipamento } from '../dashboard'
import {
  REGISTROS_POR_PAGINA,
  deveMostrarCarregarMais,
  horaCurta,
  montarListaHistorico,
  montarListaLocal,
  rotuloAtualizar,
  rotuloCarregarMais,
} from '../history'
import { formatarHorimetro } from '../hourMeter'
import {
  listRecordsForUser,
  reconcileServerRecords,
  registroPendente,
} from '../queue'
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
  sync: []
}>()

const locais = ref<QueuedRecord[]>([])
const janelaRegistros = ref<Map<string, OperationRecord>>(new Map())
const paginasCarregadas = ref(1)
const ultimaPagina = ref(1)
const mostrandoLocal = ref(true)
const carregando = ref(false)
const carregandoMais = ref(false)
const erro = ref<string | null>(null)
const erroMais = ref<string | null>(null)
const atualizadoEm = ref<string | null>(null)
const registroEncerrando = ref<QueuedRecord | null>(null)
const registroDetalhe = ref<RecordDetailData | null>(null)

let buscaEmAndamento = false

const emModoLocal = computed(() => mostrandoLocal.value || !props.online)

const janelaUuids = computed(
  () => new Set(janelaRegistros.value.keys()),
)

const registros = computed<QueuedRecord[]>(() =>
  emModoLocal.value
    ? montarListaLocal(locais.value)
    : montarListaHistorico({
        locais: locais.value,
        janelaUuids: janelaUuids.value,
      }),
)

const pendentes = computed(
  () => locais.value.filter((registro) => registroPendente(registro)).length,
)

const podeSincronizar = computed(() => props.online && !props.syncing)

const mostrarCarregarMais = computed(() => {
  if (emModoLocal.value) {
    return registros.value.length > 0
  }

  return deveMostrarCarregarMais({
    paginasCarregadas: paginasCarregadas.value,
    ultimaPagina: ultimaPagina.value,
    mostrandoLocal: false,
  })
})

function mensagem(falha: unknown, padrao: string): string {
  return falha instanceof Error && falha.message ? falha.message : padrao
}

async function recarregarLocal(): Promise<void> {
  locais.value = await listRecordsForUser(props.user.id)
}

async function buscarPaginas(
  quantidade: number,
): Promise<{ itens: OperationRecord[]; ultima: number }> {
  const porUuid = new Map<string, OperationRecord>()
  const pedidas = Math.max(1, Math.trunc(quantidade))
  let ultima = pedidas
  let total = pedidas

  for (let pagina = 1; pagina <= total; pagina += 1) {
    const resposta = await listMyRecordsPage({
      page: pagina,
      perPage: REGISTROS_POR_PAGINA,
    })

    if (pagina === 1) {
      ultima = Math.max(1, resposta.lastPage)
      total = Math.min(pedidas, ultima)
    }

    for (const registro of resposta.items) {
      porUuid.set(registro.client_uuid, registro)
    }
  }

  return { itens: [...porUuid.values()], ultima }
}

async function revalidar(): Promise<void> {
  if (buscaEmAndamento) {
    return
  }

  if (!props.online) {
    mostrandoLocal.value = true
    return
  }

  buscaEmAndamento = true
  carregando.value = true
  erro.value = null
  erroMais.value = null

  try {
    const { itens, ultima } = await buscarPaginas(paginasCarregadas.value)
    const carregadas = Math.min(
      Math.max(1, paginasCarregadas.value),
      Math.max(1, ultima),
    )

    await reconcileServerRecords(itens, props.user.id, {
      ultimaPagina: carregadas >= ultima,
    })

    janelaRegistros.value = new Map(
      itens.map((registro) => [registro.client_uuid, registro]),
    )
    paginasCarregadas.value = carregadas
    ultimaPagina.value = ultima
    mostrandoLocal.value = false
    erro.value = null
    atualizadoEm.value = new Date().toISOString()
    await recarregarLocal()
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status === 401) {
      return
    }

    mostrandoLocal.value = true
    erro.value = mensagem(
      falha,
      'Não foi possível atualizar. Mostrando os registros do aparelho.',
    )
    await recarregarLocal()
  } finally {
    carregando.value = false
    buscaEmAndamento = false
  }
}

async function carregarInicial(): Promise<void> {
  paginasCarregadas.value = 1
  ultimaPagina.value = 1
  janelaRegistros.value = new Map()
  erro.value = null
  erroMais.value = null
  atualizadoEm.value = null
  mostrandoLocal.value = true

  await recarregarLocal()

  if (!props.online) {
    return
  }

  await revalidar()
}

async function carregarMais(): Promise<void> {
  if (
    buscaEmAndamento ||
    !props.online ||
    emModoLocal.value ||
    paginasCarregadas.value >= ultimaPagina.value
  ) {
    return
  }

  buscaEmAndamento = true
  carregandoMais.value = true
  erroMais.value = null

  try {
    const proxima = paginasCarregadas.value + 1
    const resposta = await listMyRecordsPage({
      page: proxima,
      perPage: REGISTROS_POR_PAGINA,
    })
    const uniao = new Map(janelaRegistros.value)

    for (const registro of resposta.items) {
      uniao.set(registro.client_uuid, registro)
    }

    const ultima = Math.max(1, resposta.lastPage)
    const carregadas = Math.min(proxima, ultima)

    await reconcileServerRecords([...uniao.values()], props.user.id, {
      ultimaPagina: carregadas >= ultima,
    })

    janelaRegistros.value = uniao
    paginasCarregadas.value = carregadas
    ultimaPagina.value = ultima
    atualizadoEm.value = new Date().toISOString()
    await recarregarLocal()
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status === 401) {
      return
    }

    erroMais.value = mensagem(
      falha,
      'Não foi possível carregar mais registros.',
    )
  } finally {
    carregandoMais.value = false
    buscaEmAndamento = false
  }
}

watch(
  () => props.user.id,
  () => carregarInicial(),
  { immediate: true },
)

watch(
  () => props.refreshKey,
  () => {
    void revalidar()
  },
)

watch(
  () => props.online,
  (conectado) => {
    if (conectado) {
      void revalidar()
    } else {
      mostrandoLocal.value = true
    }
  },
)

const aoVoltarVisivel = (): void => {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    void revalidar()
  }
}

const aoFocar = (): void => {
  void revalidar()
}

onMounted(() => {
  document.addEventListener('visibilitychange', aoVoltarVisivel)
  window.addEventListener('focus', aoFocar)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', aoVoltarVisivel)
  window.removeEventListener('focus', aoFocar)
})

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
  await recarregarLocal()
  emit('sync')
}

async function exportar(): Promise<void> {
  const todos = await listRecordsForUser(props.user.id)
  downloadCsv(todos, `frota-${props.user.id}.csv`, {
    userId: props.user.id,
  })
}
</script>

<template>
  <section class="tela tela-historico">
    <div class="secao-cabecalho">
      <h1>Histórico</h1>
      <div class="acoes-historico">
        <button
          type="button"
          class="link-botao botao-atualizar"
          :disabled="!online || carregando"
          :aria-busy="carregando"
          @click="revalidar()"
        >
          <span v-if="carregando" class="spinner" aria-hidden="true"></span>
          {{ rotuloAtualizar(carregando) }}
        </button>
        <button
          type="button"
          class="link-botao"
          :disabled="locais.length === 0"
          @click="exportar"
        >
          Exportar CSV
        </button>
      </div>
    </div>

    <p v-if="atualizadoEm" class="dica">
      Atualizado em {{ horaCurta(atualizadoEm) }}
    </p>

    <p class="dica">
      Registros da sua conta disponíveis neste aparelho, sincronizados e
      pendentes. O dashboard mostra os últimos cinco da conta.
    </p>

    <p v-if="!online" class="aviso aviso-offline">
      Sem conexão. Mostrando todos os registros guardados no aparelho.
    </p>

    <div v-else-if="erro" class="aviso aviso-erro" role="alert">
      <span>
        Não foi possível atualizar. Mostrando os registros do aparelho.
        {{ erro }}
      </span>
      <button
        type="button"
        class="link-botao"
        :disabled="carregando"
        @click="revalidar()"
      >
        Tentar de novo
      </button>
    </div>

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

    <div v-if="mostrarCarregarMais" class="carregar-mais">
      <button
        type="button"
        class="botao botao-secundario botao-atualizar"
        :disabled="emModoLocal || carregando || carregandoMais || !online"
        :aria-busy="carregandoMais"
        @click="carregarMais()"
      >
        <span v-if="carregandoMais" class="spinner" aria-hidden="true"></span>
        {{ rotuloCarregarMais(carregandoMais) }}
      </button>
      <p v-if="erroMais" class="item-erro" role="alert">
        {{ erroMais }}
        <button
          type="button"
          class="link-botao"
          :disabled="carregandoMais || !online"
          @click="carregarMais()"
        >
          Tentar de novo
        </button>
      </p>
    </div>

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
