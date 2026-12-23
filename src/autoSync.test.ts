import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startAutoSync, type DocumentoEventos } from './autoSync'

function criarAlvo(): {
  addEventListener: (tipo: string, ouvinte: () => void) => void
  removeEventListener: (tipo: string, ouvinte: () => void) => void
  disparar: (tipo: string) => void
  quantidade: (tipo: string) => number
} {
  const ouvintes = new Map<string, Set<() => void>>()

  return {
    addEventListener(tipo, ouvinte) {
      const lista = ouvintes.get(tipo) ?? new Set()
      lista.add(ouvinte)
      ouvintes.set(tipo, lista)
    },
    removeEventListener(tipo, ouvinte) {
      ouvintes.get(tipo)?.delete(ouvinte)
    },
    disparar(tipo) {
      for (const ouvinte of [...(ouvintes.get(tipo) ?? [])]) {
        ouvinte()
      }
    },
    quantidade(tipo) {
      return ouvintes.get(tipo)?.size ?? 0
    },
  }
}

function criarDocumento(): DocumentoEventos & {
  disparar: (tipo: string) => void
  quantidade: (tipo: string) => number
} {
  const alvo = criarAlvo()

  return {
    visibilityState: 'visible',
    addEventListener: alvo.addEventListener,
    removeEventListener: alvo.removeEventListener,
    disparar: alvo.disparar,
    quantidade: alvo.quantidade,
  }
}

async function aguardarDisparos(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

describe('startAutoSync', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('dispara ao voltar online sem exigir consulta de pendências', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    const temPendencias = vi.fn(async () => true)
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => true,
      temPendencias,
      sincronizar,
      janela,
      documento,
    })

    janela.disparar('online')
    await aguardarDisparos()

    expect(temPendencias).not.toHaveBeenCalled()
    expect(sincronizar).toHaveBeenCalledTimes(1)
    expect(sincronizar).toHaveBeenCalledWith('online')

    parar()
  })

  it('ignora todos os gatilhos enquanto o app está offline', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    let conectado = false
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => conectado,
      temPendencias: () => true,
      sincronizar,
      janela,
      documento,
      intervaloMs: 1000,
    })

    janela.disparar('online')
    janela.disparar('focus')
    documento.disparar('visibilitychange')
    await vi.advanceTimersByTimeAsync(3000)
    await aguardarDisparos()

    expect(sincronizar).not.toHaveBeenCalled()

    conectado = true
    janela.disparar('focus')
    await aguardarDisparos()

    expect(sincronizar).toHaveBeenCalledWith('foco')

    parar()
  })

  it('não dispara por foco, visibilidade ou timer sem pendências', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    let pendentes = false
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => true,
      temPendencias: () => pendentes,
      sincronizar,
      janela,
      documento,
      intervaloMs: 1000,
    })

    janela.disparar('focus')
    documento.disparar('visibilitychange')
    await vi.advanceTimersByTimeAsync(2000)
    await aguardarDisparos()
    expect(sincronizar).not.toHaveBeenCalled()

    pendentes = true
    janela.disparar('focus')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenLastCalledWith('foco')

    documento.disparar('visibilitychange')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenLastCalledWith('visibilidade')

    await vi.advanceTimersByTimeAsync(1000)
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledTimes(3)

    parar()
  })

  it('só dispara por visibilidade quando o documento está visível', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => true,
      temPendencias: () => true,
      sincronizar,
      janela,
      documento,
    })

    documento.visibilityState = 'hidden'
    documento.disparar('visibilitychange')
    await aguardarDisparos()
    expect(sincronizar).not.toHaveBeenCalled()

    documento.visibilityState = 'visible'
    documento.disparar('visibilitychange')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledWith('visibilidade')

    parar()
  })

  it('não dispara enquanto a sessão não tem token', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    let pode = false
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => pode,
      estaOnline: () => true,
      temPendencias: () => true,
      sincronizar,
      janela,
      documento,
    })

    janela.disparar('online')
    janela.disparar('focus')
    await aguardarDisparos()
    expect(sincronizar).not.toHaveBeenCalled()

    pode = true
    janela.disparar('online')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledWith('online')

    parar()
  })

  it('não sincroniza com a conta marcada inativa e volta após novo login válido', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    let pode = true
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => pode,
      estaOnline: () => true,
      temPendencias: () => true,
      sincronizar,
      janela,
      documento,
      intervaloMs: 1000,
    })

    janela.disparar('online')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledTimes(1)

    pode = false
    janela.disparar('focus')
    documento.disparar('visibilitychange')
    await vi.advanceTimersByTimeAsync(2000)
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledTimes(1)

    pode = true
    janela.disparar('online')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledTimes(2)
    expect(sincronizar).toHaveBeenLastCalledWith('online')

    parar()
  })

  it('serializa gatilhos simultâneos e não duplica a rodada', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    let liberarPendencias: (valor: boolean) => void = () => {}
    const temPendencias = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          liberarPendencias = resolve
        }),
    )
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => true,
      temPendencias,
      sincronizar,
      janela,
      documento,
      intervaloMs: 1000,
    })

    janela.disparar('focus')
    documento.disparar('visibilitychange')
    janela.disparar('online')
    await vi.advanceTimersByTimeAsync(1000)

    liberarPendencias(true)
    await aguardarDisparos()

    expect(sincronizar).toHaveBeenCalledTimes(1)
    expect(temPendencias).toHaveBeenCalledTimes(1)

    parar()
  })

  it('permite nova tentativa automática depois de uma falha', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    const sincronizar = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('sem rede'))
      .mockResolvedValue(undefined)

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => true,
      temPendencias: () => true,
      sincronizar,
      janela,
      documento,
      intervaloMs: 1000,
    })

    janela.disparar('online')
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1000)
    await aguardarDisparos()
    expect(sincronizar).toHaveBeenCalledTimes(2)
    expect(sincronizar).toHaveBeenLastCalledWith('timer')

    parar()
  })

  it('remove ouvintes e temporizador na limpeza', async () => {
    const janela = criarAlvo()
    const documento = criarDocumento()
    const sincronizar = vi.fn(async () => {})

    const parar = startAutoSync({
      podeSincronizar: () => true,
      estaOnline: () => true,
      temPendencias: () => true,
      sincronizar,
      janela,
      documento,
      intervaloMs: 1000,
    })

    parar()

    janela.disparar('online')
    janela.disparar('focus')
    documento.disparar('visibilitychange')
    await vi.advanceTimersByTimeAsync(3000)
    await aguardarDisparos()

    expect(sincronizar).not.toHaveBeenCalled()
    expect(janela.quantidade('online')).toBe(0)
    expect(janela.quantidade('focus')).toBe(0)
    expect(documento.quantidade('visibilitychange')).toBe(0)
  })
})
