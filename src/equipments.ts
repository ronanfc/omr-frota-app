import { listEquipments } from './api'
import { getDatabase } from './db'
import { getSetting, setSetting } from './settings'
import type { Equipment } from './types'

export const EQUIPMENTS_CACHED_AT = 'equipments_cached_at'

/** Data da última lista de equipamentos guardada com sucesso. */
export async function getEquipmentsCachedAt(): Promise<string | null> {
  return getSetting<string>(EQUIPMENTS_CACHED_AT)
}

export async function cachedEquipments(): Promise<Equipment[]> {
  const db = await getDatabase()
  const lista = await db.getAll('equipments')

  return lista.sort(
    (a, b) =>
      (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
      String(a.code).localeCompare(String(b.code)),
  )
}

export async function saveEquipments(
  equipamentos: Equipment[],
): Promise<void> {
  const db = await getDatabase()
  const tx = db.transaction('equipments', 'readwrite')

  await tx.store.clear()

  for (const equipamento of equipamentos) {
    await tx.store.put(equipamento)
  }

  await tx.done
}

/**
 * Atualiza no cache a última leitura do equipamento depois de um registro.
 * O servidor só avança o horímetro; aqui usamos a mesma regra para não
 * mostrar um valor antigo na ficha do equipamento.
 */
export async function updateCachedEquipmentHourMeter(
  equipmentId: number,
  hourMeter: number,
): Promise<void> {
  if (!Number.isFinite(hourMeter) || hourMeter < 0) {
    return
  }

  const db = await getDatabase()
  const equipamento = await db.get('equipments', equipmentId)

  if (!equipamento || hourMeter <= equipamento.current_hour_meter) {
    return
  }

  await db.put('equipments', {
    ...equipamento,
    current_hour_meter: hourMeter,
  })
}

/**
 * Busca a lista atual e atualiza o cache; sem conexão (ou com falha de
 * rede) devolve a última lista guardada. Um 401 é propagado para o app
 * voltar ao login.
 */
export async function loadEquipments({
  online = true,
}: { online?: boolean } = {}): Promise<Equipment[]> {
  if (!online) {
    return cachedEquipments()
  }

  try {
    const equipamentos = await listEquipments()
    await saveEquipments(equipamentos)
    await setSetting(EQUIPMENTS_CACHED_AT, new Date().toISOString())

    return equipamentos
  } catch (erro) {
    if (erro && typeof erro === 'object' && 'status' in erro) {
      const status = (erro as { status?: number }).status

      if (status === 401) {
        throw erro
      }
    }

    return cachedEquipments()
  }
}
