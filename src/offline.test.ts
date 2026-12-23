import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listEquipments } from './api'
import { deleteDatabase } from './db'
import { cachedEquipments } from './equipments'
import {
  prepararDadosOffline,
  solicitarArmazenamentoPersistente,
} from './offline'

vi.mock('./api', () => ({
  listEquipments: vi.fn(),
}))

const lista = vi.mocked(listEquipments)

beforeEach(async () => {
  await deleteDatabase()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('preparo do modo offline', () => {
  it('guarda a lista de equipamentos para usar no QR e no formulário offline', async () => {
    lista.mockResolvedValue([
      {
        id: 1,
        short_code: '38A29FD7',
        code: 'Pérola',
        kind: 'maquina',
        model: 'Escavadeira',
        label: null,
        current_hour_meter: 100,
        is_active: true,
      },
    ])

    const resultado = await prepararDadosOffline({
      persistirArmazenamento: async () => true,
    })

    expect(resultado.equipamentos).toBe(true)
    expect(resultado.persistente).toBe(true)
    expect(resultado.atualizado_em).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('não falha quando a lista de equipamentos não pode ser baixada', async () => {
    lista.mockRejectedValue(new Error('Sem rede.'))

    const resultado = await prepararDadosOffline({
      persistirArmazenamento: async () => false,
    })

    expect(await cachedEquipments()).toEqual([])
    expect(resultado.persistente).toBe(false)
    expect(resultado.atualizado_em).toBeNull()
  })

  it('não falha quando o navegador não oferece armazenamento persistente', async () => {
    lista.mockResolvedValue([])

    const resultado = await prepararDadosOffline({
      persistirArmazenamento: async () => {
        throw new Error('Não suportado.')
      },
    })

    expect(resultado.equipamentos).toBe(true)
    expect(resultado.persistente).toBe(false)
  })

  it('pede armazenamento persistente quando disponível', async () => {
    const persist = vi.fn().mockResolvedValue(true)
    const persisted = vi.fn().mockResolvedValue(false)
    vi.stubGlobal('navigator', {
      storage: { persist, persisted },
    })

    expect(await solicitarArmazenamentoPersistente()).toBe(true)
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('devolve false sem Storage API', async () => {
    vi.stubGlobal('navigator', {})

    expect(await solicitarArmazenamentoPersistente()).toBe(false)
  })
})
