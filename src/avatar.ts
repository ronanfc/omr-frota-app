import {
  clearAvatarCache,
  getAvatarCache,
  saveAvatarCache,
} from './settings'
import type { AvatarCacheEntry, User } from './types'

export { clearAvatarCache, getAvatarCache }

const MAX_BYTES_PADRAO = 2 * 1024 * 1024

type ImagemFonte = ImageBitmap | HTMLImageElement

/** Iniciais do nome, no máximo duas letras. */
export function initials(nome?: string | null): string {
  const partes = String(nome ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (partes.length === 0) {
    return '?'
  }

  if (partes.length === 1) {
    return (partes[0] ?? '').slice(0, 2).toUpperCase()
  }

  return `${partes[0]?.[0] ?? ''}${partes[partes.length - 1]?.[0] ?? ''}`.toUpperCase()
}

export function ehImagem(file?: File | null): boolean {
  if (!file) {
    return false
  }

  if (file.type) {
    return file.type.startsWith('image/')
  }

  return /\.(jpe?g|png|webp)$/i.test(file.name ?? '')
}

/** Valida o arquivo antes de comprimir; devolve a mensagem ou `null`. */
export function validarArquivoImagem(
  file: File | null | undefined,
  { maxBytes = MAX_BYTES_PADRAO }: { maxBytes?: number } = {},
): string | null {
  if (!file) {
    return 'Escolha uma imagem.'
  }

  if (!ehImagem(file)) {
    return 'Escolha um arquivo de imagem (JPEG, PNG ou WebP).'
  }

  if (file.size > maxBytes) {
    return 'A imagem é maior que o limite de 2 MB depois da redução.'
  }

  return null
}

function canvasPadrao(largura: number, altura: number): HTMLCanvasElement {
  if (typeof document === 'undefined') {
    throw new Error('Não foi possível preparar a imagem neste ambiente.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura

  return canvas
}

function blobPadrao(
  canvas: HTMLCanvasElement,
  tipo: string,
  qualidade: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Não foi possível converter a imagem.'))
        }
      },
      tipo,
      qualidade,
    )
  })
}

async function bitmapPadrao(file: Blob): Promise<ImagemFonte> {
  if (globalThis.createImageBitmap) {
    return globalThis.createImageBitmap(file)
  }

  const url = URL.createObjectURL(file)

  try {
    const imagem = await new Promise<HTMLImageElement>((resolve, reject) => {
      const elemento = new Image()
      elemento.onload = () => resolve(elemento)
      elemento.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
      elemento.src = url
    })

    return imagem
  } finally {
    URL.revokeObjectURL(url)
  }
}

function ehHtmlImageElement(bitmap: ImagemFonte): bitmap is HTMLImageElement {
  return (
    typeof HTMLImageElement !== 'undefined' && bitmap instanceof HTMLImageElement
  )
}

function larguraDe(bitmap: ImagemFonte): number {
  return ehHtmlImageElement(bitmap) ? bitmap.naturalWidth : bitmap.width
}

function alturaDe(bitmap: ImagemFonte): number {
  return ehHtmlImageElement(bitmap) ? bitmap.naturalHeight : bitmap.height
}

function fecharBitmap(bitmap: ImagemFonte): void {
  if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) {
    bitmap.close()
  }
}

export interface OpcoesCompressao {
  maxSide?: number
  maxBytes?: number
  quality?: number
  createBitmap?: (file: Blob) => Promise<ImagemFonte>
  createCanvas?: (largura: number, altura: number) => HTMLCanvasElement
  toBlob?: (
    canvas: HTMLCanvasElement,
    tipo: string,
    qualidade: number,
  ) => Promise<Blob>
}

/**
 * Reduz a imagem no aparelho antes do envio. Tenta WebP e cai para JPEG
 * quando o navegador não gera o formato; diminui qualidade e tamanho até
 * caber no limite.
 */
export async function compressImage(
  file: File,
  {
    maxSide = 512,
    maxBytes = MAX_BYTES_PADRAO,
    quality = 0.85,
    createBitmap = bitmapPadrao,
    createCanvas = canvasPadrao,
    toBlob = blobPadrao,
  }: OpcoesCompressao = {},
): Promise<Blob> {
  const invalido = validarArquivoImagem(file, { maxBytes: 25 * 1024 * 1024 })

  if (invalido) {
    throw new Error(invalido)
  }

  const bitmap = await createBitmap(file)
  const larguraOriginal = larguraDe(bitmap)
  const alturaOriginal = alturaDe(bitmap)

  let lado = maxSide
  let qualidade = quality
  let resultado: Blob | null = null

  for (let tentativa = 0; tentativa < 8; tentativa += 1) {
    const escala = Math.min(1, lado / Math.max(larguraOriginal, alturaOriginal))
    const largura = Math.max(1, Math.round(larguraOriginal * escala))
    const altura = Math.max(1, Math.round(alturaOriginal * escala))
    const canvas = createCanvas(largura, altura)
    const contexto = canvas.getContext('2d')

    if (!contexto) {
      throw new Error('Não foi possível preparar a imagem neste ambiente.')
    }

    contexto.drawImage(bitmap, 0, 0, largura, altura)

    let blob: Blob | null = null

    try {
      blob = await toBlob(canvas, 'image/webp', qualidade)
    } catch {
      blob = null
    }

    if (!blob) {
      blob = await toBlob(canvas, 'image/jpeg', qualidade)
    }

    resultado = blob

    if (blob.size <= maxBytes) {
      break
    }

    qualidade = Math.max(0.4, Number((qualidade - 0.15).toFixed(2)))

    if (qualidade <= 0.4) {
      lado = Math.max(64, Math.round(lado * 0.75))
    }
  }

  fecharBitmap(bitmap)

  if (!resultado) {
    throw new Error('Não foi possível converter a imagem.')
  }

  return resultado
}

export async function limparAvatar(userId: number | null): Promise<void> {
  if (userId === null || userId === undefined) {
    return
  }

  await clearAvatarCache(userId)
}

/**
 * Mantém o Blob da foto em cache por usuário. A URL é a chave de
 * invalidação: quando muda, a imagem é baixada de novo.
 */
export async function sincronizarAvatar(
  user: Pick<User, 'id' | 'avatar_url'>,
): Promise<AvatarCacheEntry | null> {
  if (user.id === null || user.id === undefined) {
    return null
  }

  const emCache = await getAvatarCache(user.id)
  const url = user.avatar_url ?? null

  if (!url) {
    if (emCache) {
      await clearAvatarCache(user.id)
    }

    return null
  }

  if (emCache && emCache.url === url && emCache.blob) {
    return emCache
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return emCache
  }

  try {
    const resposta = await fetch(url)

    if (!resposta.ok) {
      throw new Error('Não foi possível baixar a foto.')
    }

    const blob = await resposta.blob()
    const entrada: AvatarCacheEntry = {
      user_id: user.id,
      url,
      blob,
      cached_at: new Date().toISOString(),
    }

    await saveAvatarCache(user.id, { url, blob })

    return entrada
  } catch {
    // Host alternativo sem CORS: mantém o cache anterior (ou as iniciais).
    return emCache
  }
}
