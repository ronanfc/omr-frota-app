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
  fuel_liters: string
  notes: string
}

export interface MontarAberturaInput {
  user: User
  equipamento: Equipment | null
  campos: AberturaFormulario
  precisaParada: boolean
  fotoEquipamento: Blob | null
  fotoVisor: Blob | null
  origemHorimetro: PhotoSource
  equipmentsCachedAt: string | null
}

export type ResultadoAbertura =
  | { ok: true; dados: RecordInput }
  | { ok: false; erro: string }

export function nomeDoOperador(user: Pick<User, 'name'>): string {
  return String(user.name ?? '').trim()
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
  fotoEquipamento,
  fotoVisor,
  origemHorimetro,
  equipmentsCachedAt,
}: MontarAberturaInput): ResultadoAbertura {
  if (!equipamento) {
    return { ok: false, erro: 'Escolha o equipamento.' }
  }

  if (!campos.recorded_on || !campos.recorded_at) {
    return { ok: false, erro: 'Informe a data e o horário de abertura.' }
  }

  const horimetro = parseHourMeter(campos.hour_meter)

  if (horimetro === null) {
    return { ok: false, erro: 'Informe o horímetro de abertura.' }
  }

  if (!fotoVisor) {
    return {
      ok: false,
      erro: 'Anexe a foto do visor do horímetro de abertura.',
    }
  }

  if (
    precisaParada &&
    (!campos.stop_started_on || !campos.stop_started_at || !campos.stop_reason)
  ) {
    return { ok: false, erro: 'Preencha a data, a hora e o motivo da parada.' }
  }

  return {
    ok: true,
    dados: {
      equipment_id: equipamento.id,
      equipment_code: equipamento.code,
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
      fuel_liters:
        campos.fuel_liters === '' ? null : Number(campos.fuel_liters),
      notes: campos.notes.trim() || null,
      photo_blob: fotoEquipamento,
      hour_meter_photo_blob: fotoVisor,
      hour_meter_source: origemHorimetro,
      equipment_snapshot: snapshotEquipment(equipamento),
      equipment_cache_at: equipmentsCachedAt,
    },
  }
}
