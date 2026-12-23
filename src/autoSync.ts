export type OrigemSincronizacao = 'online' | 'visibilidade' | 'foco' | 'timer'

export interface AlvoEventos {
  addEventListener: (tipo: string, ouvinte: () => void) => void
  removeEventListener: (tipo: string, ouvinte: () => void) => void
}

export interface DocumentoEventos extends AlvoEventos {
  visibilityState?: string
}

export interface OpcoesAutoSync {
  podeSincronizar: () => boolean
  estaOnline?: () => boolean
  temPendencias: () => boolean | Promise<boolean>
  sincronizar: (origem: OrigemSincronizacao) => void | Promise<void>
  intervaloMs?: number
  janela?: AlvoEventos
  documento?: DocumentoEventos
}

const INTERVALO_PADRAO_MS = 30_000

/**
 * Dispara a sincronização automática quando a conexão volta, quando o app
 * é retomado (visível/foco) e periodicamente enquanto houver pendências.
 * O callback de envio é serializado aqui para que vários gatilhos
 * simultâneos não iniciem rodadas duplicadas.
 */
export function startAutoSync({
  podeSincronizar,
  estaOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine),
  temPendencias,
  sincronizar,
  intervaloMs = INTERVALO_PADRAO_MS,
  janela,
  documento,
}: OpcoesAutoSync): () => void {
  const alvoJanela =
    janela ?? (typeof window === 'undefined' ? null : window)
  const alvoDocumento =
    documento ?? (typeof document === 'undefined' ? null : document)

  if (!alvoJanela) {
    return () => {}
  }

  let emAndamento = false

  async function disparar(
    origem: OrigemSincronizacao,
    verificarPendencias: boolean,
  ): Promise<void> {
    if (emAndamento) {
      return
    }

    emAndamento = true

    try {
      if (!estaOnline() || !podeSincronizar()) {
        return
      }

      if (verificarPendencias && !(await temPendencias())) {
        return
      }

      if (!estaOnline() || !podeSincronizar()) {
        return
      }

      await sincronizar(origem)
    } catch {
      // A falha de envio é tratada pelo callback do app; o lock é liberado
      // para permitir nova tentativa automática ou manual.
    } finally {
      emAndamento = false
    }
  }

  const aoVoltarOnline = (): void => {
    void disparar('online', false)
  }

  const aoVoltarVisivel = (): void => {
    if (alvoDocumento?.visibilityState === 'visible') {
      void disparar('visibilidade', true)
    }
  }

  const aoFocar = (): void => {
    void disparar('foco', true)
  }

  const aoTimer = (): void => {
    void disparar('timer', true)
  }

  alvoJanela.addEventListener('online', aoVoltarOnline)
  alvoJanela.addEventListener('focus', aoFocar)

  if (alvoDocumento) {
    alvoDocumento.addEventListener('visibilitychange', aoVoltarVisivel)
  }

  const timer = setInterval(aoTimer, intervaloMs)

  return () => {
    alvoJanela.removeEventListener('online', aoVoltarOnline)
    alvoJanela.removeEventListener('focus', aoFocar)

    if (alvoDocumento) {
      alvoDocumento.removeEventListener('visibilitychange', aoVoltarVisivel)
    }

    clearInterval(timer)
  }
}
