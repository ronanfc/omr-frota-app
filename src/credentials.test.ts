import { beforeEach, describe, expect, it } from 'vitest'
import {
  lerCredenciais,
  limparCredenciais,
  salvarCredenciais,
  temCredenciaisSalvas,
  validarCredenciaisOffline,
} from './credentials'
import { deleteDatabase } from './db'
import { getSetting } from './settings'
import type { User } from './types'

const USER: User = {
  id: 7,
  name: 'Operador',
  email: 'operador@example.com',
  role: 'operador',
  is_active: true,
  avatar_url: null,
}

beforeEach(async () => {
  await deleteDatabase()
})

describe('credenciais offline', () => {
  it('guarda criptografado e valida e-mail e senha', async () => {
    expect(
      await salvarCredenciais('Operador@Example.com', 'segredo', USER),
    ).toBe(true)
    expect(await temCredenciaisSalvas()).toBe(true)

    const lidas = await lerCredenciais()

    expect(lidas?.email).toBe('Operador@Example.com')
    expect(lidas?.senha).toBe('segredo')
    expect(lidas?.user.id).toBe(7)
    expect(
      await validarCredenciaisOffline('operador@example.com', 'segredo'),
    ).not.toBeNull()
    expect(
      await validarCredenciaisOffline('operador@example.com', 'errada'),
    ).toBeNull()
  })

  it('não deixa a senha em texto puro no IndexedDB', async () => {
    await salvarCredenciais('operador@example.com', 'segredo', USER)

    const cru = JSON.stringify(await getSetting<unknown>('credenciais'))
    const chave = JSON.stringify(await getSetting<unknown>('credenciais_chave'))

    expect(cru).not.toContain('segredo')
    expect(chave).not.toContain('segredo')
  })

  it('limpa as credenciais', async () => {
    await salvarCredenciais('operador@example.com', 'segredo', USER)
    await limparCredenciais()

    expect(await temCredenciaisSalvas()).toBe(false)
    expect(await lerCredenciais()).toBeNull()
  })
})
