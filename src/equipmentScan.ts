import { cachedEquipments, loadEquipments } from './equipments'
import { normalizarShortCode, parseEquipmentQr } from './qr'
import type { Equipment, QueuedRecord } from './types'

export type EquipmentScanStatus =
  | 'achado'
  | 'nao_encontrado_online'
  | 'nao_encontrado_offline'
  | 'invalido'

export interface EquipmentScanResult {
  status: EquipmentScanStatus
  equipment?: Equipment
  token?: string
}

/** Procura o equipamento pelo código curto, sem diferenciar caixa. */
export function encontrarEquipamento(
  equipamentos: Equipment[],
  token: string,
): Equipment | null {
  const alvo = normalizarShortCode(token)

  return (
    equipamentos.find(
      (equipamento) => normalizarShortCode(equipamento.short_code) === alvo,
    ) ?? null
  )
}

/** Registro aberto do mesmo equipamento, para retomar em vez de criar outro. */
export function encontrarRegistroAberto(
  registros: QueuedRecord[],
  equipmentId: number,
): QueuedRecord | null {
  return (
    registros.find(
      (registro) =>
        !registro.closed_on && String(registro.equipment_id) === String(equipmentId),
    ) ?? null
  )
}

/**
 * Resolve o QR contra o cache. Quando online e o código não está no cache,
 * atualiza a lista e tenta uma vez. Um 401 é propagado para o app voltar ao
 * login; as demais falhas viram `nao_encontrado_online`.
 */
export async function resolveEquipmentScan(
  payload: string | null | undefined,
  { online }: { online: boolean },
): Promise<EquipmentScanResult> {
  const token = parseEquipmentQr(payload)

  if (!token) {
    return { status: 'invalido' }
  }

  const cache = await cachedEquipments()
  const achado = encontrarEquipamento(cache, token)

  if (achado) {
    return { status: 'achado', equipment: achado, token }
  }

  if (!online) {
    return { status: 'nao_encontrado_offline', token }
  }

  let atualizados: Equipment[]

  try {
    atualizados = await loadEquipments({ online: true })
  } catch (erro) {
    if ((erro as { status?: number })?.status === 401) {
      throw erro
    }

    return { status: 'nao_encontrado_online', token }
  }

  const depois = encontrarEquipamento(atualizados, token)

  return depois
    ? { status: 'achado', equipment: depois, token }
    : { status: 'nao_encontrado_online', token }
}
