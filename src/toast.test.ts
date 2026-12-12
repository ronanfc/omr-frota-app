import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  executarAcaoToast,
  fecharToast,
  mostrarToast,
  toast,
} from './toast'

beforeEach(() => {
  vi.useFakeTimers()
  fecharToast()
})

afterEach(() => {
  fecharToast()
  vi.useRealTimers()
})

describe('toast', () => {
  it('mostra o aviso e some depois do tempo', () => {
    mostrarToast('Salvo no aparelho.', { duracao: 3000 })

    expect(toast.value).toEqual({
      mensagem: 'Salvo no aparelho.',
      tipo: 'sucesso',
      acao: null,
    })

    vi.advanceTimersByTime(2999)
    expect(toast.value).not.toBeNull()

    vi.advanceTimersByTime(1)
    expect(toast.value).toBeNull()
  })

  it('substitui a mensagem anterior e reinicia o tempo', () => {
    mostrarToast('Primeiro.', { duracao: 2000 })
    vi.advanceTimersByTime(1000)
    mostrarToast('Segundo.', { tipo: 'erro', duracao: 2000 })

    vi.advanceTimersByTime(1999)
    expect(toast.value?.mensagem).toBe('Segundo.')
    expect(toast.value?.tipo).toBe('erro')

    vi.advanceTimersByTime(1)
    expect(toast.value).toBeNull()
  })

  it('fecha antes do tempo quando o operador dispensa', () => {
    mostrarToast('Aviso.', { duracao: 5000 })
    fecharToast()

    expect(toast.value).toBeNull()
    vi.advanceTimersByTime(5000)
    expect(toast.value).toBeNull()
  })

  it('executa a ação e fecha o toast', () => {
    const acao = vi.fn()

    mostrarToast('Registro salvo.', {
      acao: { rotulo: 'Ver no início', executar: acao },
    })

    executarAcaoToast()

    expect(acao).toHaveBeenCalledTimes(1)
    expect(toast.value).toBeNull()
  })
})
