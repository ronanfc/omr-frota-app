import { updateProfileName } from './api'
import { saveUser } from './settings'
import type { User } from './types'

export const NOME_MAX = 120

/** Devolve a mensagem de erro ou `null` quando o nome serve. */
export function validarNome(nome: string | null | undefined): string | null {
  const texto = String(nome ?? '').trim()

  if (!texto) {
    return 'Informe o nome do operador.'
  }

  if (texto.length > NOME_MAX) {
    return `O nome pode ter no máximo ${NOME_MAX} caracteres.`
  }

  return null
}

export function estaOnline(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') {
    return true
  }

  return navigator.onLine
}

/**
 * Salva o nome no servidor e atualiza os dados guardados no aparelho.
 * Nome e foto exigem conexão: não existe fila de perfil.
 */
export async function salvarNome({
  nome,
  online = estaOnline(),
  requisicao = updateProfileName,
  persistir = saveUser,
}: {
  nome: string
  online?: boolean
  requisicao?: (nome: string) => Promise<User>
  persistir?: (usuario: User) => Promise<void>
}): Promise<User> {
  const erro = validarNome(nome)

  if (erro) {
    throw new Error(erro)
  }

  if (!online) {
    throw new Error('A alteração do nome exige conexão.')
  }

  const usuario = await requisicao(String(nome).trim())
  await persistir(usuario)

  return usuario
}
