import { compararRegistros } from './queue'
import type { OperationRecord, QueuedRecord } from './types'

function mesmoDono(registro: OperationRecord, userId: number): boolean {
  return String(registro.user_id) === String(userId)
}

/**
 * Funde a última página vinda do servidor com os pendentes do mesmo
 * operador, deduplicando por `client_uuid`. O registro do servidor vence
 * quando o mesmo lançamento aparece nos dois lados, porque ele já saiu do
 * aparelho.
 */
export function mergeDashboard({
  cached = [],
  pending = [],
  userId,
  limit = 5,
}: {
  cached?: OperationRecord[]
  pending?: QueuedRecord[]
  userId: number | null | undefined
  limit?: number
}): OperationRecord[] {
  if (userId === null || userId === undefined) {
    return []
  }

  const porUuid = new Map<string, OperationRecord>()

  for (const registro of cached) {
    if (!mesmoDono(registro, userId)) {
      continue
    }

    porUuid.set(registro.client_uuid, {
      ...registro,
      sync_status: 'synced',
    })
  }

  for (const registro of pending) {
    if (!mesmoDono(registro, userId)) {
      continue
    }

    const encerramentoPendente =
      Boolean(registro.closed_on) && registro.close_sync_status !== 'synced'

    if (registro.sync_status === 'synced' && !encerramentoPendente) {
      continue
    }

    // Um encerramento ainda não sincronizado é mais novo que a versão
    // aberta que o servidor devolveu; ele precisa aparecer no dashboard.
    if (encerramentoPendente) {
      porUuid.set(registro.client_uuid, registro)
      continue
    }

    if (!porUuid.has(registro.client_uuid)) {
      porUuid.set(registro.client_uuid, registro)
    }
  }

  return [...porUuid.values()].sort(compararRegistros).slice(0, limit)
}

/** Código do equipamento, venha ele do servidor ou da fila local. */
export function codigoEquipamento(registro: OperationRecord): string {
  return registro.equipment?.code ?? registro.equipment_code ?? 'Equipamento'
}

/** Texto do botão de atualização manual da lista do dashboard. */
export function rotuloAtualizacao(carregando: boolean): string {
  return carregando ? 'Atualizando…' : 'Atualizar'
}

/** Texto do status/ação de sincronização exibido no dashboard. */
export function rotuloSincronizacao(
  pendentes: number,
  sincronizando = false,
): string {
  if (sincronizando) {
    return 'Sincronizando…'
  }

  const total = Math.max(0, Math.trunc(pendentes))

  if (total === 0) {
    return 'Tudo sincronizado'
  }

  return `Sincronizar ${total} ${total === 1 ? 'registro' : 'registros'}`
}
