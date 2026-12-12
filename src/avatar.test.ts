import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  compressImage,
  initials,
  limparAvatar,
  sincronizarAvatar,
  validarArquivoImagem,
} from './avatar'
import { deleteDatabase } from './db'
import { getAvatarCache, saveAvatarCache } from './settings'
import type { User } from './types'

function arquivo(overrides: Partial<File> & { type?: string } = {}): File {
  return {
    name: 'foto.jpg',
    type: 'image/jpeg',
    size: 1000,
    ...overrides,
  } as File
}

beforeEach(async () => {
  await deleteDatabase()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('iniciais e validação', () => {
  it('usa a primeira e a última inicial do nome', () => {
    expect(initials('João da Silva')).toBe('JS')
    expect(initials('Maria')).toBe('MA')
    expect(initials('')).toBe('?')
  })

  it('recusa arquivo que não é imagem e arquivo acima do limite', () => {
    expect(
      validarArquivoImagem(arquivo({ type: 'application/pdf' })),
    ).toMatch(/imagem/i)
    expect(
      validarArquivoImagem(arquivo({ size: 5 * 1024 * 1024 })),
    ).toMatch(/2 MB/i)
    expect(validarArquivoImagem(arquivo({ size: 1024 }))).toBeNull()
  })
})

describe('compressão da foto', () => {
  it('reduz o lado maior para 512 px e devolve um Blob', async () => {
    const desenhos: { w: number; h: number }[] = []
    const blob = { size: 1000, type: 'image/webp' } as Blob

    const resultado = await compressImage(arquivo(), {
      maxSide: 512,
      createBitmap: async () =>
        ({ width: 2048, height: 1024 }) as unknown as ImageBitmap,
      createCanvas: (largura: number, altura: number) =>
        ({
          getContext: () => ({
            drawImage: (_bitmap: unknown, _x: number, _y: number, w: number, h: number) =>
              desenhos.push({ w, h }),
          }),
        }) as unknown as HTMLCanvasElement,
      toBlob: async () => blob,
    })

    expect(resultado).toBe(blob)
    expect(desenhos[0]).toEqual({ w: 512, h: 256 })
  })

  it('diminui a qualidade até caber no limite', async () => {
    let chamadas = 0
    const blobGrande = { size: 3 * 1024 * 1024, type: 'image/webp' } as Blob
    const blobOk = { size: 900 * 1024, type: 'image/webp' } as Blob

    const resultado = await compressImage(arquivo({ type: 'image/png' }), {
      maxBytes: 2 * 1024 * 1024,
      createBitmap: async () =>
        ({ width: 1000, height: 1000 }) as unknown as ImageBitmap,
      createCanvas: () =>
        ({
          getContext: () => ({ drawImage: () => {} }),
        }) as unknown as HTMLCanvasElement,
      toBlob: async () => {
        chamadas += 1
        return chamadas < 3 ? blobGrande : blobOk
      },
    })

    expect(resultado).toBe(blobOk)
    expect(chamadas).toBe(3)
  })
})

describe('cache da foto por usuário', () => {
  it('guarda e limpa o Blob de cada operador separadamente', async () => {
    const blob = new Blob(['foto'], { type: 'image/webp' })

    await saveAvatarCache(7, { url: 'https://exemplo/7.webp', blob })
    await saveAvatarCache(9, { url: 'https://exemplo/9.webp', blob })

    expect((await getAvatarCache(7))?.url).toBe('https://exemplo/7.webp')
    expect((await getAvatarCache(9))?.url).toBe('https://exemplo/9.webp')

    await limparAvatar(7)

    expect(await getAvatarCache(7)).toBeNull()
    expect(await getAvatarCache(9)).not.toBeNull()
  })

  it('baixa de novo somente quando a URL muda', async () => {
    const fetchFalso = vi.fn(async () => ({
      ok: true,
      blob: async () => new Blob(['x'], { type: 'image/webp' }),
    }))

    vi.stubGlobal('fetch', fetchFalso)

    await sincronizarAvatar({ id: 7, avatar_url: 'https://exemplo/a.webp' })
    await sincronizarAvatar({ id: 7, avatar_url: 'https://exemplo/a.webp' })

    expect(fetchFalso).toHaveBeenCalledTimes(1)

    await sincronizarAvatar({ id: 7, avatar_url: 'https://exemplo/b.webp' })

    expect(fetchFalso).toHaveBeenCalledTimes(2)
    expect((await getAvatarCache(7))?.url).toBe('https://exemplo/b.webp')
  })

  it('sem foto no servidor limpa o cache e devolve nulo', async () => {
    await saveAvatarCache(7, {
      url: 'https://exemplo/a.webp',
      blob: new Blob(['x']),
    })

    const resultado = await sincronizarAvatar({ id: 7, avatar_url: null })

    expect(resultado).toBeNull()
    expect(await getAvatarCache(7)).toBeNull()
  })

  it('falha ao baixar mantém o cache anterior', async () => {
    await saveAvatarCache(7, {
      url: 'https://exemplo/a.webp',
      blob: new Blob(['x']),
    })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))

    const resultado = await sincronizarAvatar({
      id: 7,
      avatar_url: 'https://exemplo/b.webp',
    })

    expect(resultado?.url).toBe('https://exemplo/a.webp')
  })
})

// Mantém o tipo User usado nas asserções acima sem depender de dados reais.
export const USUARIO_EXEMPLO: User = {
  id: 7,
  name: 'João da Silva',
  email: 'joao@exemplo.test',
  role: 'operador',
  is_active: true,
  avatar_url: null,
}
