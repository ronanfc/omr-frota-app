<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { formatarLitros, rotuloSimNao } from '../abastecimento'
import {
  dataBr,
  dataHoraBr,
  rotuloMotivo,
  rotuloOrigem,
  rotuloSituacao,
} from '../constants'
import { formatarHorimetro } from '../hourMeter'
import type { RecordDetailData } from '../types'

const props = defineProps<{
  record: RecordDetailData
}>()

const emit = defineEmits<{
  close: []
}>()

const codigo = computed(
  () =>
    props.record.equipment?.code ??
    props.record.equipment_code ??
    'Equipamento',
)
const modelo = computed(
  () =>
    props.record.equipment?.model ??
    props.record.equipment_snapshot?.model ??
    null,
)
const identificacao = computed(
  () => props.record.equipment_snapshot?.label ?? null,
)
const fechado = computed(() => Boolean(props.record.closed_on))
const operador = computed(() => props.record.operator_name || '—')
const situacao = computed(() => rotuloSituacao(props.record.status))
const motivoParada = computed(() => {
  if (props.record.stop_reason_label) {
    return props.record.stop_reason_label
  }

  return props.record.stop_reason
    ? rotuloMotivo(props.record.stop_reason)
    : null
})
const previsaoRetorno = computed(() =>
  props.record.return_forecast_at
    ? String(props.record.return_forecast_at).replace('T', ' ')
    : null,
)
const syncInfo = computed(() => {
  if (props.record.close_sync_status === 'error') {
    return 'Falha no envio do encerramento.'
  }

  if (props.record.sync_status === 'error') {
    return 'Falha no envio da abertura.'
  }

  if (props.record.close_sync_status === 'pending') {
    return 'Encerramento pendente de envio.'
  }

  if (props.record.sync_status === 'pending') {
    return 'Abertura pendente de envio.'
  }

  if (
    props.record.sync_status === 'synced' ||
    props.record.close_sync_status === 'synced'
  ) {
    return 'Enviado ao servidor.'
  }

  return null
})

const motivosErroEnvio = computed(() => {
  const motivos: string[] = []

  if (props.record.sync_status === 'error' && props.record.last_error) {
    motivos.push(props.record.last_error)
  }

  if (props.record.close_sync_status === 'error' && props.record.close_last_error) {
    motivos.push(props.record.close_last_error)
  }

  return motivos
})

function urlFoto(blob: Blob | null | undefined, url?: string | null): string | null {
  if (blob && typeof URL !== 'undefined' && URL.createObjectURL) {
    return URL.createObjectURL(blob)
  }

  if (url) {
    return url
  }

  return null
}

const fotoAbertura = urlFoto(
  props.record.hour_meter_photo_blob,
  props.record.photo_url,
)
const fotoEquipamento = urlFoto(
  props.record.photo_blob,
  props.record.equipment_photo_url,
)
const fotoEncerramento = urlFoto(
  props.record.closing_hour_meter_photo_blob,
  props.record.closing_hour_meter_photo_url,
)

onBeforeUnmount(() => {
  for (const url of [fotoAbertura, fotoEquipamento, fotoEncerramento]) {
    if (url?.startsWith('blob:')) {
      URL.revokeObjectURL(url)
    }
  }
})
</script>

<template>
  <Teleport to="body">
  <div class="modal-fundo" role="dialog" aria-modal="true" aria-label="Detalhes do registro">
    <div class="modal-caixa modal-caixa-larga modal-caixa-detalhe">
      <div class="modal-corpo">
        <header class="modal-topo">
          <div>
            <h2>{{ codigo }} · {{ fechado ? 'Encerrado' : 'Aberto' }}</h2>
            <p class="dica">
              {{ modelo || 'Modelo não informado' }}
              <template v-if="identificacao"> · {{ identificacao }}</template>
            </p>
          </div>
          <button
            type="button"
            class="link-botao"
            aria-label="Fechar detalhes"
            @click="emit('close')"
          >
            ✕
          </button>
        </header>

      <section class="detalhe-secao">
        <h3>Equipamento</h3>
        <dl class="detalhe-lista">
          <div><dt>Código</dt><dd>{{ codigo }}</dd></div>
          <div><dt>Modelo</dt><dd>{{ modelo || '—' }}</dd></div>
          <div><dt>Identificação</dt><dd>{{ identificacao || '—' }}</dd></div>
          <div><dt>Situação</dt><dd>{{ situacao }}</dd></div>
        </dl>
      </section>

      <section class="detalhe-secao">
        <h3>Abertura</h3>
        <dl class="detalhe-lista">
          <div><dt>Data e hora</dt><dd>{{ dataHoraBr(record) }}</dd></div>
          <div><dt>Horímetro</dt><dd>{{ formatarHorimetro(record.hour_meter) }} h</dd></div>
          <div><dt>Origem</dt><dd>{{ rotuloOrigem(record.hour_meter_source) }}</dd></div>
          <div><dt>Operador</dt><dd>{{ operador }}</dd></div>
          <div v-if="record.location"><dt>Local</dt><dd>{{ record.location }}</dd></div>
          <div>
            <dt>Necessita de abastecimento</dt>
            <dd>{{ rotuloSimNao(record.needs_refueling) }}</dd>
          </div>
          <div>
            <dt>Abastecimento</dt>
            <dd>{{ formatarLitros(record.fuel_liters) }}</dd>
          </div>
        </dl>

        <p v-if="record.notes" class="detalhe-texto">
          <strong>Observações:</strong> {{ record.notes }}
        </p>

        <div v-if="motivoParada || record.stop_started_on" class="detalhe-parada">
          <h4>Parada</h4>
          <dl class="detalhe-lista">
            <div v-if="motivoParada"><dt>Motivo</dt><dd>{{ motivoParada }}</dd></div>
            <div v-if="record.stop_started_on">
              <dt>Início</dt>
              <dd>{{ dataBr(record.stop_started_on) }} {{ record.stop_started_at }}</dd>
            </div>
            <div v-if="previsaoRetorno">
              <dt>Previsão de retorno</dt><dd>{{ previsaoRetorno }}</dd>
            </div>
          </dl>
        </div>

        <div v-if="fotoAbertura || fotoEquipamento" class="detalhe-fotos">
          <figure v-if="fotoAbertura" class="detalhe-foto">
            <img :src="fotoAbertura" alt="Visor do horímetro de abertura" loading="lazy" />
            <figcaption>Visor de abertura</figcaption>
          </figure>
          <figure v-if="fotoEquipamento" class="detalhe-foto">
            <img :src="fotoEquipamento" alt="Foto do equipamento" loading="lazy" />
            <figcaption>Equipamento</figcaption>
          </figure>
        </div>
      </section>

      <section class="detalhe-secao">
        <h3>Encerramento</h3>
        <p v-if="!fechado" class="dica">Registro ainda aberto.</p>
        <template v-else>
          <dl class="detalhe-lista">
            <div><dt>Data e hora</dt><dd>{{ dataBr(record.closed_on) }} {{ record.closed_at }}</dd></div>
            <div><dt>Horímetro</dt><dd>{{ formatarHorimetro(record.closing_hour_meter) }} h</dd></div>
            <div><dt>Origem</dt><dd>{{ rotuloOrigem(record.closing_hour_meter_source) }}</dd></div>
            <div>
              <dt>Necessita de abastecimento</dt>
              <dd>{{ rotuloSimNao(record.closing_needs_refueling) }}</dd>
            </div>
            <div>
              <dt>Abastecimento</dt>
              <dd>{{ formatarLitros(record.closing_fuel_liters) }}</dd>
            </div>
          </dl>
          <div v-if="fotoEncerramento" class="detalhe-fotos">
            <figure class="detalhe-foto">
              <img :src="fotoEncerramento" alt="Visor do horímetro de encerramento" loading="lazy" />
              <figcaption>Visor de encerramento</figcaption>
            </figure>
          </div>
        </template>
      </section>

      <section v-if="record.cache_warning" class="detalhe-secao">
        <h3>Aviso</h3>
        <p class="mensagem-aviso">{{ record.cache_warning }}</p>
      </section>

      <section v-if="syncInfo" class="detalhe-secao">
        <h3>Envio</h3>
        <p class="dica">{{ syncInfo }}</p>
      </section>

        <p class="dica detalhe-auditoria">
          ID do registro: {{ record.client_uuid }}
        </p>
        <p
          v-for="(motivo, indice) in motivosErroEnvio"
          :key="indice"
          class="detalhe-erro-envio"
        >
          <small>{{ motivo }}</small>
        </p>
      </div>

      <footer class="modal-rodape">
        <button
          type="button"
          class="botao botao-primario"
          @click="emit('close')"
        >
          Fechar
        </button>
      </footer>
    </div>
  </div>
  </Teleport>
</template>

<style scoped>
.modal-caixa-detalhe {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}

.modal-corpo {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 1.25rem;
}

.modal-rodape {
  flex: none;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid var(--borda);
  background: var(--superficie);
}

.modal-rodape .botao {
  width: 100%;
}

.detalhe-secao {
  margin-top: 1rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--borda);
}

.detalhe-secao h3 {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  color: var(--texto);
}

.detalhe-secao h4 {
  margin: 0 0 0.35rem;
  font-size: 0.85rem;
  color: var(--texto-suave);
}

.detalhe-lista {
  display: grid;
  gap: 0.35rem;
  margin: 0;
}

.detalhe-lista > div {
  display: flex;
  gap: 0.75rem;
  justify-content: space-between;
  font-size: 0.9rem;
}

.detalhe-lista dt {
  color: var(--texto-suave);
}

.detalhe-lista dd {
  margin: 0;
  text-align: right;
  word-break: break-word;
}

.detalhe-texto {
  margin: 0.5rem 0 0;
  font-size: 0.9rem;
}

.detalhe-parada {
  margin-top: 0.75rem;
}

.detalhe-fotos {
  display: grid;
  gap: 0.75rem;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  margin-top: 0.75rem;
}

.detalhe-foto {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin: 0;
  font-size: 0.8rem;
  color: var(--texto-suave);
}

.detalhe-foto img {
  width: 100%;
  max-height: 260px;
  border: 1px solid var(--borda);
  border-radius: 0.75rem;
  background: var(--fundo-2);
  object-fit: contain;
}

.detalhe-auditoria {
  margin-top: 1rem;
  word-break: break-all;
}

.detalhe-erro-envio {
  margin: 0.35rem 0 0;
  color: var(--erro-texto);
  overflow-wrap: anywhere;
}

.detalhe-erro-envio small {
  font-size: 0.78rem;
}
</style>
