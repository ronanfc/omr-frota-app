import { snapshotEquipment } from './cacheWarning'
import { parseHourMeter } from './hourMeter'
import type {
  Equipment,
  OperationStatus,
  PhotoSource,
  RecordInput,
  StopReason,
  User,
} from './types'

export interface AberturaFormulario {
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

export interface AbastecimentoAbertura {
  needs_refueling: boolean | null
  fuel_liters: number | null
}

export interface MontarAberturaInput {
  user: User
  equipamento: Equipment | null
  campos: AberturaFormulario
  precisaParada: boolean
  abastecimento: AbastecimentoAbertura | null
  fotoEquipamento: Blob | null
  fotoVisor: Blob | null
  origemHorimetro: PhotoSource
  equipmentsCachedAt: string | null
}

export interface ValidarAberturaInput {
  equipamento: Equipment | null
  campos: AberturaFormulario
  precisaParada: boolean
  fotoVisor: Blob | null
}

export type ResultadoAbertura =
  | { ok: true; dados: RecordInput }
  | { ok: false; erro: string }

export function nomeDoOperador(user: Pick<User, 'name'>): string {
  return String(user.name ?? '').trim()
}

/** Valida o formulário antes de abrir a pergunta de abastecimento. */
export function validarAbertura({
  equipamento,
  campos,
  precisaParada,
  fotoVisor,
}: ValidarAberturaInput): string | null {
  if (!equipamento) {
    return 'Escolha o equipamento.'
  }

  if (!campos.recorded_on || !campos.recorded_at) {
    return 'Informe a data e o horário de abertura.'
  }

  if (parseHourMeter(campos.hour_meter) === null) {
    return 'Informe o horímetro de abertura.'
  }

  if (!fotoVisor) {
    return 'Anexe a foto do visor do horímetro de abertura.'
  }

  if (
    precisaParada &&
    (!campos.stop_started_on || !campos.stop_started_at || !campos.stop_reason)
  ) {
    return 'Preencha a data, a hora e o motivo da parada.'
  }

  return null
}

/**
 * Monta o `RecordInput` da abertura. A validação fica aqui para o componente
 * e os testes usarem a mesma regra; o operador vem sempre da sessão.
 */
export function montarAbertura({
  user,
  equipamento,
  campos,
  precisaParada,
  abastecimento,
  fotoEquipamento,
  fotoVisor,
  origemHorimetro,
  equipmentsCachedAt,
}: MontarAberturaInput): ResultadoAbertura {
  const erro = validarAbertura({
    equipamento,
    campos,
    precisaParada,
    fotoVisor,
  })

  if (erro) {
    return { ok: false, erro }
  }

  if (!abastecimento || typeof abastecimento.needs_refueling !== 'boolean') {
    return { ok: false, erro: 'Responda se necessita de abastecimento.' }
  }

  if (
    abastecimento.fuel_liters !== null &&
    (!Number.isFinite(abastecimento.fuel_liters) ||
      abastecimento.fuel_liters < 0)
  ) {
    return { ok: false, erro: 'Informe uma quantidade de litros válida.' }
  }

  const horimetro = parseHourMeter(campos.hour_meter) as number

  return {
    ok: true,
    dados: {
      equipment_id: equipamento!.id,
      equipment_code: equipamento!.code,
      recorded_on: campos.recorded_on,
      recorded_at: campos.recorded_at,
      operator_name: nomeDoOperador(user),
      hour_meter: horimetro,
      status: campos.status as OperationStatus,
      stop_started_on: precisaParada ? campos.stop_started_on : null,
      stop_started_at: precisaParada ? campos.stop_started_at : null,
      stop_reason: precisaParada ? (campos.stop_reason as StopReason) : null,
      return_forecast_at:
        precisaParada && campos.return_forecast_at
          ? campos.return_forecast_at
          : null,
      location: campos.location.trim() || null,
      needs_refueling: abastecimento.needs_refueling,
      fuel_liters: abastecimento.needs_refueling
        ? abastecimento.fuel_liters
        : null,
      notes: campos.notes.trim() || null,
      photo_blob: fotoEquipamento,
      hour_meter_photo_blob: fotoVisor,
      hour_meter_source: origemHorimetro,
      equipment_snapshot: snapshotEquipment(equipamento!),
      equipment_cache_at: equipmentsCachedAt,
    },
  }
}
