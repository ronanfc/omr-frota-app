import { closeRecord, createRecord } from './api'
import { buildCacheWarning } from './cacheWarning'
import { loadEquipments, updateCachedEquipmentHourMeter } from './equipments'
import {
  listPendingForUser,
  markCloseError,
  markClosed,
  markCreated,
  markError,
  setCacheWarning,
} from './queue'
import type { QueuedRecord, SyncProgress, SyncResult } from './types'

let emExecucao: Promise<SyncResult> | null = null

/**
 * Mantém a última leitura do equipamento no cache coerente com o registro
 * sincronizado; a ficha do equipamento deixa de mostrar um valor antigo.
 */
async function atualizarCacheEquipamento(registro: QueuedRecord): Promise<void> {
  const leitura = registro.closing_hour_meter ?? registro.hour_meter

  try {
    await updateCachedEquipmentHourMeter(registro.equipment_id, leitura)
  } catch {
    // Cache best-effort: o registro já foi sincronizado.
  }
}

function statusDoErro(erro: unknown): number | undefined {
  if (erro && typeof erro === 'object' && 'status' in erro) {
    const status = (erro as { status?: unknown }).status
    return typeof status === 'number' ? status : undefined
  }

  return undefined
}

function mensagemDoErro(erro: unknown): string | undefined {
  if (erro instanceof Error) {
    return erro.message
  }

  if (erro && typeof erro === 'object' && 'message' in erro) {
    const mensagem = (erro as { message?: unknown }).message
    return typeof mensagem === 'string' ? mensagem : undefined
  }

  return undefined
}

/**
 * Envia, em sequência, somente os registros do usuário autenticado. A
 * criação e o encerramento são etapas distintas: se o registro já existe no
 * servidor, envia só o encerramento; se foi criado e encerrado offline antes
 * do primeiro sync, envia o registro completo já encerrado. Um 401
 * interrompe a rodada porque o token não serve mais para nenhum envio.
 */
export async function syncPending({
  userId,
  onProgress,
  online = false,
}: {
  userId?: number | null
  onProgress?: (progresso: SyncProgress) => void
  online?: boolean
} = {}): Promise<SyncResult> {
  if (!userId) {
    return { sent: 0, failed: 0, remaining: 0 }
  }

  if (emExecucao) {
    return emExecucao
  }

  emExecucao = (async (): Promise<SyncResult> => {
    const pendentes = await listPendingForUser(userId)
    let sent = 0
    let failed = 0

    // Antes de enviar, atualiza a lista e anota os registros que vieram de
    // um cache desatualizado. Se a busca falhar, o envio continua sem aviso.
    if (online && pendentes.length > 0) {
      try {
        const atuais = await loadEquipments({ online: true })

        for (const registro of pendentes) {
          const aviso = buildCacheWarning(registro, atuais)

          if (aviso && registro.cache_warning !== aviso) {
            const atualizado = await setCacheWarning(registro.client_uuid, aviso)
            registro.cache_warning = atualizado?.cache_warning ?? aviso
          }
        }
      } catch (erro) {
        if (statusDoErro(erro) === 401) {
          return { sent: 0, failed: 0, remaining: pendentes.length }
        }
      }
    }

    for (const registro of pendentes) {
      try {
        if (!registro.server_id) {
          const resposta = await createRecord(registro)

          await markCreated(registro.client_uuid, resposta, {
            closedTogether: Boolean(registro.closed_on),
          })
          await atualizarCacheEquipamento(registro)
          sent += 1
        } else if (
          registro.closed_on &&
          registro.close_sync_status !== 'synced'
        ) {
          const resposta = await closeRecord(registro)
          await markClosed(registro.client_uuid, resposta)
          await atualizarCacheEquipamento(registro)
          sent += 1
        }
      } catch (erro) {
        if (statusDoErro(erro) === 401) {
          break
        }

        if (!registro.server_id) {
          await markError(registro.client_uuid, mensagemDoErro(erro))
        } else {
          await markCloseError(registro.client_uuid, mensagemDoErro(erro))
        }

        failed += 1
      }

      onProgress?.({ sent, failed, total: pendentes.length })
    }

    const restantes = await listPendingForUser(userId)

    return { sent, failed, remaining: restantes.length }
  })()

  try {
    return await emExecucao
  } finally {
    emExecucao = null
  }
}

/**
 * Dispara a sincronização quando a conexão volta. Retorna a função para
 * remover o ouvinte.
 */
export function startAutoSync({
  getUserId,
  onSynced,
}: {
  getUserId?: () => number | null
  onSynced?: (resultado: SyncResult) => void
} = {}): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }

  const aoVoltarOnline = async (): Promise<void> => {
    const userId = getUserId?.()

    if (!userId) {
      return
    }

    const resultado = await syncPending({ userId, online: true })
    onSynced?.(resultado)
  }

  window.addEventListener('online', aoVoltarOnline)

  return () => window.removeEventListener('online', aoVoltarOnline)
}
