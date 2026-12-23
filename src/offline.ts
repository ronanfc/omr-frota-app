import { getEquipmentsCachedAt, loadEquipments } from './equipments'

export interface ResultadoPreparoOffline {
  equipamentos: boolean
  persistente: boolean
  atualizado_em: string | null
}

/**
 * Pede ao navegador para não descartar o IndexedDB (fila, fotos, cache do
 * dashboard e credenciais) quando o aparelho estiver com pouco espaço.
 */
export async function solicitarArmazenamentoPersistente(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return false
    }

    if (
      typeof navigator.storage.persisted === 'function' &&
      (await navigator.storage.persisted())
    ) {
      return true
    }

    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/**
 * Prepara o aparelho para funcionar sem internet logo depois do login:
 * guarda a lista de equipamentos (usada pelo QR e pelo formulário manual) e
 * pede armazenamento persistente. Falhas não interrompem o app.
 */
export async function prepararDadosOffline({
  carregarEquipamentos = () => loadEquipments({ online: true }),
  persistirArmazenamento = solicitarArmazenamentoPersistente,
}: {
  carregarEquipamentos?: () => Promise<unknown>
  persistirArmazenamento?: () => Promise<boolean>
} = {}): Promise<ResultadoPreparoOffline> {
  let equipamentos = false
  let persistente = false

  try {
    await carregarEquipamentos()
    equipamentos = true
  } catch {
    equipamentos = false
  }

  try {
    persistente = await persistirArmazenamento()
  } catch {
    persistente = false
  }

  let atualizadoEm: string | null = null

  try {
    atualizadoEm = await getEquipmentsCachedAt()
  } catch {
    atualizadoEm = null
  }

  return {
    equipamentos,
    persistente,
    atualizado_em: atualizadoEm,
  }
}
