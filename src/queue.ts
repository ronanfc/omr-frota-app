import { getDatabase } from './db'
import type {
  CloseRecordInput,
  OperationRecord,
  QueuedRecord,
  RecordInput,
} from './types'

export function novoClientUuid(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID()
  }

  // Fallback improvável: ambientes sem crypto.randomUUID.
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80

  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** Ordena do lançamento mais recente para o mais antigo. */
export function compararRegistros(
  a: Pick<OperationRecord, 'recorded_on' | 'recorded_at' | 'created_at'>,
  b: Pick<OperationRecord, 'recorded_on' | 'recorded_at' | 'created_at'>,
): number {
  const chaveA = `${a.recorded_on ?? ''}T${a.recorded_at ?? ''}|${a.created_at ?? ''}`
  const chaveB = `${b.recorded_on ?? ''}T${b.recorded_at ?? ''}|${b.created_at ?? ''}`

  return chaveB.localeCompare(chaveA)
}

export function estaEncerrado(registro: QueuedRecord): boolean {
  return Boolean(registro.closed_on)
}

/** Um registro ainda precisa de envio da criação ou do encerramento. */
export function registroPendente(registro: QueuedRecord): boolean {
  if (registro.sync_status !== 'synced') {
    return true
  }

  return estaEncerrado(registro) && registro.close_sync_status !== 'synced'
}

/**
 * Grava a abertura no aparelho antes de qualquer contato com o servidor.
 * O `client_uuid` é gerado aqui e reutilizado em todas as tentativas.
 */
export async function enqueueRecord(
  dados: RecordInput,
  { userId, uuid = null }: { userId: number; uuid?: string | null },
): Promise<QueuedRecord> {
  if (!userId) {
    throw new Error('É preciso estar autenticado para salvar um registro.')
  }

  const db = await getDatabase()

  const registro: QueuedRecord = {
    ...dados,
    client_uuid: uuid ?? novoClientUuid(),
    user_id: userId,
    sync_status: 'pending',
    close_sync_status: 'none',
    attempts: 0,
    last_error: null,
    close_last_error: null,
    created_at: new Date().toISOString(),
  }

  await db.put('records', registro)

  return registro
}

export async function getRecord(
  clientUuid: string,
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  return (await db.get('records', clientUuid)) ?? null
}

/**
 * Garante que um registro vindo do servidor exista no aparelho antes de
 * encerrar. Isso permite encerrar um registro aberto que não está na fila
 * local (por exemplo, aberto em outro aparelho ou após reinstalar o PWA).
 */
export async function ensureLocalRecord(
  registro: OperationRecord,
  userId: number,
): Promise<QueuedRecord> {
  const db = await getDatabase()
  const existente = await db.get('records', registro.client_uuid)

  if (existente) {
    return existente
  }

  if (registro.id === undefined || registro.id === null) {
    throw new Error('Registro do servidor sem identificador.')
  }

  // O dashboard entrega um objeto reativo do Vue. O IndexedDB não consegue
  // clonar proxies (`#<Object> could not be cloned`), então gravamos uma
  // cópia simples. O registro do servidor não tem blobs.
  const dados = JSON.parse(JSON.stringify(registro)) as OperationRecord

  const agora = new Date().toISOString()
  const local: QueuedRecord = {
    ...dados,
    user_id: userId,
    sync_status: 'synced',
    close_sync_status: dados.closed_on ? 'synced' : 'none',
    attempts: 0,
    last_error: null,
    close_last_error: null,
    created_at: dados.created_at ?? agora,
    synced_at: agora,
    server_id: dados.id as number,
  }

  await db.put('records', local)

  return local
}

export async function listRecordsForUser(
  userId: number,
): Promise<QueuedRecord[]> {
  const db = await getDatabase()
  const registros = await db.getAllFromIndex('records', 'by_user', userId)

  return registros.sort(compararRegistros)
}

export async function listPendingForUser(
  userId: number,
): Promise<QueuedRecord[]> {
  const registros = await listRecordsForUser(userId)

  return registros.filter(registroPendente)
}

export async function countPendingForUser(userId: number): Promise<number> {
  return (await listPendingForUser(userId)).length
}

/**
 * Ordem do servidor: mais recente primeiro por `recorded_on` e
 * `recorded_at`; empate pelo `id` (ou `server_id`) e, por fim, `created_at`.
 * Negativo quando `a` vem antes de `b`.
 */
function compararOrdemServidor(
  a: Pick<OperationRecord, 'recorded_on' | 'recorded_at' | 'id' | 'created_at'> & {
    server_id?: number | null
  },
  b: Pick<OperationRecord, 'recorded_on' | 'recorded_at' | 'id' | 'created_at'> & {
    server_id?: number | null
  },
): number {
  const chaveA = `${a.recorded_on ?? ''}T${a.recorded_at ?? ''}`
  const chaveB = `${b.recorded_on ?? ''}T${b.recorded_at ?? ''}`

  if (chaveA !== chaveB) {
    return chaveB.localeCompare(chaveA)
  }

  const idA = a.id ?? a.server_id ?? 0
  const idB = b.id ?? b.server_id ?? 0

  if (idA !== idB) {
    return idB - idA
  }

  return (b.created_at ?? '').localeCompare(a.created_at ?? '')
}

/**
 * Versão local de um registro sincronizado: o servidor vence em todos os
 * campos exibidos, preservando o que só existe no aparelho (blobs das fotos,
 * snapshot do equipamento, cache e identificadores locais).
 */
function sincronizarCopiaLocal(
  local: QueuedRecord,
  servidor: OperationRecord,
  agora: string,
): QueuedRecord {
  const dados = JSON.parse(JSON.stringify(servidor)) as OperationRecord
  const closeClientUuid =
    (
      servidor as {
        close_client_uuid?: string | null
      }
    ).close_client_uuid ??
    local.close_client_uuid ??
    null

  return {
    ...dados,
    user_id: local.user_id,
    created_at: local.created_at,
    photo_blob: local.photo_blob ?? null,
    hour_meter_photo_blob: local.hour_meter_photo_blob ?? null,
    closing_hour_meter_photo_blob: local.closing_hour_meter_photo_blob ?? null,
    equipment_snapshot: local.equipment_snapshot ?? null,
    equipment_cache_at: local.equipment_cache_at ?? null,
    close_client_uuid: closeClientUuid,
    sync_status: 'synced',
    attempts: 0,
    last_error: null,
    synced_at: agora,
    server_id: servidor.id ?? local.server_id ?? null,
    close_sync_status: servidor.closed_on ? 'synced' : 'none',
    close_last_error: null,
    closed_synced_at: servidor.closed_on
      ? (local.closed_synced_at ?? agora)
      : local.closed_synced_at,
  }
}

/**
 * Reconcilia a cópia local com os registros do servidor. Em registro
 * sincronizado, a versão do servidor prevalece (inclusive em registro aberto
 * e em campos alterados no painel). Criação e encerramento locais ainda
 * pendentes prevalecem até a sincronização. Fora da faixa consultada, as
 * cópias sincronizadas mais antigas permanecem; com `ultimaPagina`, a faixa é
 * a conta inteira e as cópias ausentes são removidas (ou voltam à fila se
 * faltar `server_id`).
 */
export async function reconcileServerRecords(
  registros: OperationRecord[],
  userId: number,
  { ultimaPagina = false }: { ultimaPagina?: boolean } = {},
): Promise<void> {
  const db = await getDatabase()
  const uuidsDoServidor = new Set(
    registros.map((registro) => registro.client_uuid),
  )
  const agora = new Date().toISOString()

  for (const servidor of registros) {
    const local = await db.get('records', servidor.client_uuid)

    if (!local) {
      // Registro criado no painel ou em outro aparelho: espelha no
      // aparelho para o histórico da conta ficar completo.
      await ensureLocalRecord(servidor, userId)
      continue
    }

    if (local.user_id !== userId) {
      continue
    }

    // Criação local ainda não confirmada: o aparelho é a fonte da verdade.
    if (local.sync_status !== 'synced') {
      continue
    }

    // Um encerramento local ainda pendente é mais novo que o servidor;
    // não o sobrescreve com a versão antiga.
    if (local.closed_on && local.close_sync_status !== 'synced') {
      continue
    }

    await db.put('records', sincronizarCopiaLocal(local, servidor, agora))
  }

  // Cópias locais sincronizadas que não existem mais na faixa consultada
  // saem do aparelho. Sem `ultimaPagina`, só é analisada a faixa que vai do
  // registro mais recente até o mais antigo da janela carregada.
  const locais = await listRecordsForUser(userId)
  const maisAntigo =
    registros.length > 0 ? registros[registros.length - 1] : null

  for (const local of locais) {
    if (local.sync_status !== 'synced') {
      continue
    }

    if (local.closed_on && local.close_sync_status !== 'synced') {
      continue
    }

    if (uuidsDoServidor.has(local.client_uuid)) {
      continue
    }

    if (!ultimaPagina) {
      if (!maisAntigo) {
        continue
      }

      if (compararOrdemServidor(local, maisAntigo) > 0) {
        continue
      }
    }

    // Nunca recebeu id do servidor: a criação não chegou lá. Volta para
    // a fila para aparecer no início e ser sincronizada.
    if (!local.server_id) {
      await db.put('records', {
        ...local,
        sync_status: 'pending',
        attempts: 0,
        last_error: null,
      })
      continue
    }

    await db.delete('records', local.client_uuid)
  }
}

/**
 * Grava o encerramento no aparelho. O registro fica encerrado localmente e
 * com o encerramento pendente de sync; a abertura não é alterada.
 */
export async function closeQueuedRecord(
  clientUuid: string,
  dados: CloseRecordInput & { close_client_uuid?: string | null },
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  const registro = await db.get('records', clientUuid)

  if (!registro || registro.closed_on) {
    return null
  }

  const atualizado: QueuedRecord = {
    ...registro,
    ...dados,
    close_client_uuid: dados.close_client_uuid ?? novoClientUuid(),
    close_sync_status: 'pending',
    close_last_error: null,
  }

  await db.put('records', atualizado)

  return atualizado
}

/**
 * Marca a criação como confirmada. Se o registro foi criado já encerrado no
 * mesmo POST, o encerramento também é marcado.
 */
export async function markCreated(
  clientUuid: string,
  respostaServidor: OperationRecord | null = null,
  { closedTogether = false }: { closedTogether?: boolean } = {},
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  const registro = await db.get('records', clientUuid)

  if (!registro) {
    return null
  }

  const agora = new Date().toISOString()

  const atualizado: QueuedRecord = {
    ...registro,
    sync_status: 'synced',
    synced_at: agora,
    last_error: null,
    server_id: respostaServidor?.id ?? registro.server_id ?? null,
    close_sync_status: closedTogether ? 'synced' : registro.close_sync_status,
    closed_synced_at: closedTogether ? agora : registro.closed_synced_at,
    close_last_error: closedTogether ? null : registro.close_last_error,
  }

  await db.put('records', atualizado)

  return atualizado
}

/** Compatibilidade com a fila anterior, que só conhecia a criação. */
export async function markSynced(
  clientUuid: string,
  respostaServidor: OperationRecord | null = null,
): Promise<QueuedRecord | null> {
  return markCreated(clientUuid, respostaServidor)
}

export async function markClosed(
  clientUuid: string,
  respostaServidor: OperationRecord | null = null,
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  const registro = await db.get('records', clientUuid)

  if (!registro) {
    return null
  }

  const atualizado: QueuedRecord = {
    ...registro,
    close_sync_status: 'synced',
    closed_synced_at: new Date().toISOString(),
    close_last_error: null,
    server_id: respostaServidor?.id ?? registro.server_id ?? null,
  }

  await db.put('records', atualizado)

  return atualizado
}

/** Falha de envio da criação. */
export async function markError(
  clientUuid: string,
  mensagem: string | undefined,
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  const registro = await db.get('records', clientUuid)

  if (!registro) {
    return null
  }

  const atualizado: QueuedRecord = {
    ...registro,
    sync_status: 'error',
    attempts: (registro.attempts ?? 0) + 1,
    last_error: mensagem || 'Falha ao enviar o registro.',
  }

  await db.put('records', atualizado)

  return atualizado
}

/** Falha de envio do encerramento; o registro continua encerrado localmente. */
export async function markCloseError(
  clientUuid: string,
  mensagem: string | undefined,
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  const registro = await db.get('records', clientUuid)

  if (!registro) {
    return null
  }

  const atualizado: QueuedRecord = {
    ...registro,
    close_sync_status: 'error',
    close_last_error: mensagem || 'Falha ao enviar o encerramento.',
  }

  await db.put('records', atualizado)

  return atualizado
}

/** Grava o aviso de cache calculado antes do envio. */
export async function setCacheWarning(
  clientUuid: string,
  aviso: string | null,
): Promise<QueuedRecord | null> {
  const db = await getDatabase()
  const registro = await db.get('records', clientUuid)

  if (!registro) {
    return null
  }

  const atualizado: QueuedRecord = {
    ...registro,
    cache_warning: aviso,
  }

  await db.put('records', atualizado)

  return atualizado
}
