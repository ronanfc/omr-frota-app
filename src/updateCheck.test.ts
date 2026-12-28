import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import {
  iniciarVerificacaoAtualizacao,
  type AlvoEventos,
  type DocumentoEventos,
} from './updateCheck'

function alvo(): AlvoEventos & {
  disparar: (tipo: string) => void
  ouvintes: Map<string, Set<() => void>>
} {
  const ouvintes = new Map<string, Set<() => void>>()

  return {
    ouvintes,
    addEventListener(tipo, ouvinte) {
      const conjunto = ouvintes.get(tipo) ?? new Set()
      conjunto.add(ouvinte)
      ouvintes.set(tipo, conjunto)
    },
    removeEventListener(tipo, ouvinte) {
      ouvintes.get(tipo)?.delete(ouvinte)
    },
    disparar(tipo) {
      for (const ouvinte of ouvintes.get(tipo) ?? []) {
        ouvinte()
      }
    },
  }
}

function documentoFake(): DocumentoEventos & {
  disparar: (tipo: string) => void
  definirVisivel: (valor: boolean) => void
  ouvintes: Map<string, Set<() => void>>
} {
  const base = alvo()
  let visivel = true

  return {
    ...base,
    get visibilityState() {
      return visivel ? 'visible' : 'hidden'
    },
    definirVisivel(valor: boolean) {
      visivel = valor
    },
  }
}

describe('verificação de atualização do service worker', () => {
  let janela: ReturnType<typeof alvo>
  let documento: ReturnType<typeof documentoFake>
  let update: Mock<() => Promise<unknown>>

  beforeEach(() => {
    vi.useFakeTimers()
    janela = alvo()
    documento = documentoFake()
    update = vi.fn<() => Promise<unknown>>().mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function iniciar(extra: { intervaloMs?: number; throttleMs?: number } = {}) {
    return iniciarVerificacaoAtualizacao({
      registro: { update },
      janela,
      documento,
      intervaloMs: extra.intervaloMs ?? 60_000,
      throttleMs: extra.throttleMs ?? 10_000,
    })
  }

  it('confere ao voltar visível, no foco, ao recuperar conexão e no intervalo', async () => {
    iniciar({ intervaloMs: 60_000, throttleMs: 10_000 })
    expect(update).not.toHaveBeenCalled()

    documento.disparar('visibilitychange')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(10_000)
    janela.disparar('focus')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(10_000)
    janela.disparar('online')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(3)

    vi.advanceTimersByTime(40_000)
    expect(update).toHaveBeenCalledTimes(4)
  })

  it('ignora visibilitychange escondido e respeita o intervalo mínimo entre consultas', async () => {
    iniciar({ intervaloMs: 600_000, throttleMs: 30_000 })

    documento.definirVisivel(false)
    documento.disparar('visibilitychange')
    expect(update).not.toHaveBeenCalled()

    documento.definirVisivel(true)
    documento.disparar('visibilitychange')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(1)

    // Foco e visível chegam juntos: a segunda chamada não duplica.
    janela.disparar('focus')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(30_000)
    janela.disparar('focus')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('não dispara outra consulta enquanto uma está em andamento', async () => {
    let resolver!: (valor?: unknown) => void
    update.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolver = resolve
        }),
    )
    iniciar({ intervaloMs: 600_000, throttleMs: 0 })

    janela.disparar('focus')
    vi.advanceTimersByTime(1)
    janela.disparar('online')
    expect(update).toHaveBeenCalledTimes(1)

    resolver(undefined)
    await Promise.resolve()
    await Promise.resolve()

    janela.disparar('focus')
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('ignora falha de rede e tenta de novo no próximo gatilho', async () => {
    update.mockRejectedValueOnce(new Error('offline'))

    const parar = iniciar({ intervaloMs: 600_000, throttleMs: 10_000 })

    janela.disparar('focus')
    await Promise.resolve()
    await Promise.resolve()

    vi.advanceTimersByTime(10_000)
    janela.disparar('online')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(2)

    parar()
  })

  it('remove os ouvintes e o temporizador ao parar', () => {
    const parar = iniciar({ intervaloMs: 60_000, throttleMs: 0 })

    parar()

    expect(janela.ouvintes.get('focus')?.size ?? 0).toBe(0)
    expect(janela.ouvintes.get('online')?.size ?? 0).toBe(0)
    expect(documento.ouvintes.get('visibilitychange')?.size ?? 0).toBe(0)

    janela.disparar('focus')
    documento.disparar('visibilitychange')
    vi.advanceTimersByTime(120_000)
    expect(update).not.toHaveBeenCalled()
  })
})
