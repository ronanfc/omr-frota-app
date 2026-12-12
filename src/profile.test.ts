import { describe, expect, it, vi } from 'vitest'
import { salvarNome, validarNome } from './profile'
import type { User } from './types'

const USUARIO: User = {
  id: 7,
  name: 'João Souza',
  email: 'joao@exemplo.test',
  role: 'operador',
  is_active: true,
  avatar_url: null,
}

describe('nome do operador', () => {
  it('aceita nome com conteúdo e recusa vazio ou longo demais', () => {
    expect(validarNome('João')).toBeNull()
    expect(validarNome('   ')).toMatch(/informe/i)
    expect(validarNome('a'.repeat(121))).toMatch(/120/)
  })

  it('grava no servidor e persiste o usuário atualizado', async () => {
    const requisicao = vi.fn(async () => USUARIO)
    const persistir = vi.fn(async () => {})

    const resultado = await salvarNome({
      nome: '  João Souza  ',
      online: true,
      requisicao,
      persistir,
    })

    expect(requisicao).toHaveBeenCalledWith('João Souza')
    expect(persistir).toHaveBeenCalledWith(USUARIO)
    expect(resultado).toBe(USUARIO)
  })

  it('bloqueia a alteração sem conexão', async () => {
    const requisicao = vi.fn()

    await expect(
      salvarNome({ nome: 'João', online: false, requisicao }),
    ).rejects.toThrow(/conexão/i)

    expect(requisicao).not.toHaveBeenCalled()
  })

  it('não persiste quando o servidor recusa', async () => {
    const persistir = vi.fn()

    await expect(
      salvarNome({
        nome: 'João',
        online: true,
        requisicao: async () => {
          throw new Error('Nome inválido.')
        },
        persistir,
      }),
    ).rejects.toThrow('Nome inválido.')

    expect(persistir).not.toHaveBeenCalled()
  })

  it('não chama o servidor quando o nome é inválido', async () => {
    const requisicao = vi.fn()

    await expect(
      salvarNome({ nome: '', online: true, requisicao }),
    ).rejects.toThrow(/informe/i)

    expect(requisicao).not.toHaveBeenCalled()
  })
})
