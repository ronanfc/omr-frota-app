import { deleteSetting, getSetting, setSetting } from './settings'
import type { User } from './types'

const CHAVE = 'credenciais_chave'
const DADOS = 'credenciais'
const TAMANHO_CHAVE = 32
const TAMANHO_IV = 12

export interface Credenciais {
  email: string
  senha: string
  user: User
}

interface DadosCriptografados {
  iv: number[]
  dados: number[]
  atualizado_em: string
}

function temWebCrypto(): boolean {
  return (
    typeof globalThis.crypto !== 'undefined' &&
    Boolean(globalThis.crypto.subtle)
  )
}

/**
 * A chave é gerada no aparelho e importada como CryptoKey não exportável.
 * Ela fica no IndexedDB junto com o texto cifrado (AES-GCM). Isso protege
 * o conteúdo em repouso contra leitura casual; como qualquer segredo no
 * navegador, não substitui a segurança do aparelho/conta.
 */
async function obterChave(): Promise<CryptoKey | null> {
  if (!temWebCrypto()) {
    return null
  }

  let bruto = await getSetting<number[]>(CHAVE)

  if (!Array.isArray(bruto) || bruto.length !== TAMANHO_CHAVE) {
    bruto = Array.from(
      globalThis.crypto.getRandomValues(new Uint8Array(TAMANHO_CHAVE)),
    )
    await setSetting(CHAVE, bruto)
  }

  try {
    return await globalThis.crypto.subtle.importKey(
      'raw',
      new Uint8Array(bruto),
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt'],
    )
  } catch {
    return null
  }
}

export async function salvarCredenciais(
  email: string,
  senha: string,
  user: User,
): Promise<boolean> {
  const chave = await obterChave()

  if (!chave) {
    return false
  }

  try {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(TAMANHO_IV))
    const texto = new TextEncoder().encode(
      JSON.stringify({ email: email.trim(), senha, user }),
    )
    const cifrado = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      chave,
      texto,
    )
    const dados: DadosCriptografados = {
      iv: Array.from(iv),
      dados: Array.from(new Uint8Array(cifrado)),
      atualizado_em: new Date().toISOString(),
    }

    await setSetting(DADOS, dados)

    return true
  } catch {
    return false
  }
}

export async function lerCredenciais(): Promise<Credenciais | null> {
  const guardado = await getSetting<DadosCriptografados>(DADOS)

  if (
    !guardado ||
    !Array.isArray(guardado.iv) ||
    !Array.isArray(guardado.dados)
  ) {
    return null
  }

  const chave = await obterChave()

  if (!chave) {
    return null
  }

  try {
    const decifrado = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(guardado.iv) },
      chave,
      new Uint8Array(guardado.dados),
    )
    const parsed = JSON.parse(
      new TextDecoder().decode(decifrado),
    ) as Partial<Credenciais>

    if (
      typeof parsed.email !== 'string' ||
      typeof parsed.senha !== 'string' ||
      !parsed.user
    ) {
      return null
    }

    return {
      email: parsed.email,
      senha: parsed.senha,
      user: parsed.user as User,
    }
  } catch {
    await limparCredenciais()

    return null
  }
}

export async function validarCredenciaisOffline(
  email: string,
  senha: string,
): Promise<Credenciais | null> {
  const credenciais = await lerCredenciais()

  if (!credenciais) {
    return null
  }

  const mesmoEmail =
    credenciais.email.trim().toLowerCase() === email.trim().toLowerCase()

  return mesmoEmail && credenciais.senha === senha ? credenciais : null
}

export async function temCredenciaisSalvas(): Promise<boolean> {
  const guardado = await getSetting<DadosCriptografados>(DADOS)

  return Boolean(
    guardado && Array.isArray(guardado.iv) && Array.isArray(guardado.dados),
  )
}

export async function limparCredenciais(): Promise<void> {
  await Promise.all([deleteSetting(DADOS), deleteSetting(CHAVE)])
}
