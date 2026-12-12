import { logout, setApiToken } from './api'
import { estaOnline } from './profile'
import { clearSession } from './settings'

/** Texto que acompanha a confirmação quando há registros ainda no aparelho. */
export function mensagemPendentesSaida(pendentes: number): string {
  const total = Math.max(0, Math.trunc(pendentes))

  if (total === 0) {
    return ''
  }

  return `\n\n${total} ${
    total === 1 ? 'registro pendente fica' : 'registros pendentes ficam'
  } no aparelho e só ${
    total === 1 ? 'será enviado' : 'serão enviados'
  } quando este mesmo usuário entrar de novo.`
}

export function textoConfirmacaoSaida(pendentes: number): string {
  return `Sair da conta?${mensagemPendentesSaida(pendentes)}`
}

export interface OpcoesSaida {
  userId?: number | null
  pendentes?: number
  online?: boolean
  confirmar?: (texto: string) => boolean
  requisicaoLogout?: () => Promise<void>
  limparSessao?: (userId: number | null) => Promise<void>
  limparToken?: () => void
}

/**
 * Fluxo único de saída usado pelo menu e pela tela de perfil. Sair no
 * aparelho nunca depende do servidor: a falha do logout remoto é ignorada.
 */
export async function sairDaConta({
  userId = null,
  pendentes = 0,
  online = estaOnline(),
  confirmar = (texto: string): boolean =>
    typeof window === 'undefined' ? true : window.confirm(texto),
  requisicaoLogout = logout,
  limparSessao = clearSession,
  limparToken = (): void => setApiToken(null),
}: OpcoesSaida = {}): Promise<boolean> {
  if (!confirmar(textoConfirmacaoSaida(pendentes))) {
    return false
  }

  try {
    if (online) {
      await requisicaoLogout()
    }
  } catch {
    // Sair no aparelho não pode depender do servidor.
  }

  limparToken()
  await limparSessao(userId)

  return true
}
