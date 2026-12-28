export interface RegistroServiceWorker {
  update: () => Promise<unknown>
}

export interface AlvoEventos {
  addEventListener: (tipo: string, ouvinte: () => void) => void
  removeEventListener: (tipo: string, ouvinte: () => void) => void
}

export interface DocumentoEventos extends AlvoEventos {
  visibilityState?: string
}

export interface OpcoesVerificacaoAtualizacao {
  registro: RegistroServiceWorker
  intervaloMs?: number
  throttleMs?: number
  janela?: AlvoEventos | null
  documento?: DocumentoEventos | null
}

const INTERVALO_PADRAO_MS = 30 * 60_000
const THROTTLE_PADRAO_MS = 60_000

/**
 * Pede ao navegador para conferir se há um novo service worker quando o app
 * é retomado (visível/foco), quando a conexão volta e periodicamente.
 *
 * O registro do app só consulta o `sw.js` na abertura; um PWA instalado que
 * fica em segundo plano não navega e, sem estes gatilhos, continua rodando a
 * versão antiga. Com `registerType: 'autoUpdate'`, ao encontrar e ativar o
 * service worker novo o app recarrega sozinho.
 */
export function iniciarVerificacaoAtualizacao({
  registro,
  intervaloMs = INTERVALO_PADRAO_MS,
  throttleMs = THROTTLE_PADRAO_MS,
  janela = typeof window === 'undefined' ? null : window,
  documento = typeof document === 'undefined' ? null : document,
}: OpcoesVerificacaoAtualizacao): () => void {
  let ultimaVerificacao = 0
  let emAndamento = false

  async function verificar(): Promise<void> {
    if (emAndamento) {
      return
    }

    const agora = Date.now()

    if (ultimaVerificacao > 0 && agora - ultimaVerificacao < throttleMs) {
      return
    }

    ultimaVerificacao = agora
    emAndamento = true

    try {
      await registro.update()
    } catch {
      // Sem conexão ou service worker indisponível: tenta no próximo gatilho.
    } finally {
      emAndamento = false
    }
  }

  const aoVoltarVisivel = (): void => {
    if (documento?.visibilityState === 'visible') {
      void verificar()
    }
  }

  const aoFocar = (): void => {
    void verificar()
  }

  const aoVoltarOnline = (): void => {
    void verificar()
  }

  janela?.addEventListener('focus', aoFocar)
  janela?.addEventListener('online', aoVoltarOnline)

  if (documento) {
    documento.addEventListener('visibilitychange', aoVoltarVisivel)
  }

  const timer = setInterval(() => {
    void verificar()
  }, intervaloMs)

  return () => {
    janela?.removeEventListener('focus', aoFocar)
    janela?.removeEventListener('online', aoVoltarOnline)

    if (documento) {
      documento.removeEventListener('visibilitychange', aoVoltarVisivel)
    }

    clearInterval(timer)
  }
}
