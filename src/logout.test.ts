import { describe, expect, it, vi } from 'vitest'
import {
  mensagemPendentesSaida,
  sairDaConta,
  textoConfirmacaoSaida,
} from './logout'

describe('aviso de saída com pendências', () => {
  it('não acrescenta aviso quando não há pendências', () => {
    expect(mensagemPendentesSaida(0)).toBe('')
    expect(textoConfirmacaoSaida(0)).toBe('Sair da conta?')
  })

  it('usa singular para um registro', () => {
    const mensagem = mensagemPendentesSaida(1)

    expect(mensagem).toContain('1 registro pendente fica')
    expect(mensagem).toContain('será enviado')
    expect(mensagem).not.toContain('serão enviados')
  })

  it('usa plural para vários registros', () => {
    const mensagem = mensagemPendentesSaida(3)

    expect(mensagem).toContain('3 registros pendentes ficam')
    expect(mensagem).toContain('serão enviados')
    expect(mensagem).not.toContain('será enviado')
  })
})

describe('fluxo compartilhado de saída', () => {
  it('não limpa nada quando o operador cancela', async () => {
    const confirmar = vi.fn(() => false)
    const requisicaoLogout = vi.fn(async () => {})
    const limparSessao = vi.fn(async (_userId: number | null) => {})
    const limparToken = vi.fn()

    const saiu = await sairDaConta({
      userId: 7,
      pendentes: 2,
      confirmar,
      requisicaoLogout,
      limparSessao,
      limparToken,
    })

    expect(saiu).toBe(false)
    expect(confirmar).toHaveBeenCalledWith(textoConfirmacaoSaida(2))
    expect(requisicaoLogout).not.toHaveBeenCalled()
    expect(limparSessao).not.toHaveBeenCalled()
    expect(limparToken).not.toHaveBeenCalled()
  })

  it('revoga no servidor e limpa a sessão quando está online', async () => {
    const requisicaoLogout = vi.fn(async () => {})
    const limparSessao = vi.fn(async (_userId: number | null) => {})
    const limparToken = vi.fn()

    const saiu = await sairDaConta({
      userId: 7,
      online: true,
      confirmar: () => true,
      requisicaoLogout,
      limparSessao,
      limparToken,
    })

    expect(saiu).toBe(true)
    expect(requisicaoLogout).toHaveBeenCalledTimes(1)
    expect(limparToken).toHaveBeenCalledTimes(1)
    expect(limparSessao).toHaveBeenCalledWith(7)
  })

  it('sai no aparelho sem contatar o servidor quando está offline', async () => {
    const requisicaoLogout = vi.fn(async () => {})
    const limparSessao = vi.fn(async (_userId: number | null) => {})
    const limparToken = vi.fn()

    const saiu = await sairDaConta({
      userId: 7,
      online: false,
      confirmar: () => true,
      requisicaoLogout,
      limparSessao,
      limparToken,
    })

    expect(saiu).toBe(true)
    expect(requisicaoLogout).not.toHaveBeenCalled()
    expect(limparToken).toHaveBeenCalledTimes(1)
    expect(limparSessao).toHaveBeenCalledWith(7)
  })

  it('não impede a saída local quando o logout remoto falha', async () => {
    const limparSessao = vi.fn(async (_userId: number | null) => {})
    const limparToken = vi.fn()

    const saiu = await sairDaConta({
      userId: 7,
      online: true,
      confirmar: () => true,
      requisicaoLogout: async () => {
        throw new Error('servidor indisponível')
      },
      limparSessao,
      limparToken,
    })

    expect(saiu).toBe(true)
    expect(limparToken).toHaveBeenCalledTimes(1)
    expect(limparSessao).toHaveBeenCalledWith(7)
  })
})
