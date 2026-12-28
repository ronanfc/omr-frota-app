import { compararRegistros, registroPendente } from './queue'
import type { QueuedRecord } from './types'

export const REGISTROS_POR_PAGINA = 20

/**
 * Monta a lista exibida no Histórico: os registros da janela do servidor
 * (carregados nas páginas 1..N, já reconciliados no aparelho) mais os
 * pendentes locais do usuário. Deduplica por `client_uuid` e ordena do mais
 * recente para o mais antigo, na mesma ordem do servidor.
 */
export function montarListaHistorico({
  locais,
  janelaUuids,
}: {
  locais: QueuedRecord[]
  janelaUuids: ReadonlySet<string>
}): QueuedRecord[] {
  const porUuid = new Map<string, QueuedRecord>()

  for (const registro of locais) {
    if (
      !janelaUuids.has(registro.client_uuid) &&
      !registroPendente(registro)
    ) {
      continue
    }

    porUuid.set(registro.client_uuid, registro)
  }

  return [...porUuid.values()].sort(compararRegistros)
}

/** Modo local (offline ou falha ao atualizar): todos os registros do usuário. */
export function montarListaLocal(locais: QueuedRecord[]): QueuedRecord[] {
  return [...locais].sort(compararRegistros)
}

/** O botão Carregar mais só aparece com conexão e enquanto houver páginas. */
export function deveMostrarCarregarMais({
  paginasCarregadas,
  ultimaPagina,
  mostrandoLocal,
}: {
  paginasCarregadas: number
  ultimaPagina: number
  mostrandoLocal: boolean
}): boolean {
  return !mostrandoLocal && paginasCarregadas < ultimaPagina
}

/** Horário local da última atualização bem-sucedida, no formato HH:mm. */
export function horaCurta(iso: string | null): string {
  if (!iso) {
    return ''
  }

  try {
    return new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

/** Texto do botão de atualização manual do Histórico. */
export function rotuloAtualizar(carregando: boolean): string {
  return carregando ? 'Atualizando…' : 'Atualizar'
}

/** Texto do botão Carregar mais enquanto a próxima página é buscada. */
export function rotuloCarregarMais(carregando: boolean): string {
  return carregando ? 'Carregando…' : 'Carregar mais'
}
