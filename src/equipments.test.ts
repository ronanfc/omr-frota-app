import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listEquipments } from './api'
import { deleteDatabase } from './db'
import {
  cachedEquipments,
  getEquipmentsCachedAt,
  loadEquipments,
  updateCachedEquipmentHourMeter,
} from './equipments'
import type { Equipment } from './types'

vi.mock('./api', () => ({
  listEquipments: vi.fn(),
}))

const lista = vi.mocked(listEquipments)

const PEROLA: Equipment = {
  id: 1,
  short_code: '38A29FD7',
  code: 'Pérola',
  kind: 'maquina',
  model: 'Escavadeira',
  label: null,
  current_hour_meter: 100,
  is_active: true,
}

beforeEach(async () => {
  await deleteDatabase()
  vi.clearAllMocks()
})

describe('cache de equipamentos', () => {
  it('guarda a lista e a data da última atualização', async () => {
    lista.mockResolvedValue([PEROLA])

    const equipamentos = await loadEquipments({ online: true })

    expect(equipamentos).toEqual([PEROLA])
    expect(await cachedEquipments()).toEqual([PEROLA])
    expect(await getEquipmentsCachedAt()).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('offline devolve o cache', async () => {
    lista.mockResolvedValue([PEROLA])
    await loadEquipments({ online: true })

    const equipamentos = await loadEquipments({ online: false })

    expect(equipamentos).toEqual([PEROLA])
    expect(lista).toHaveBeenCalledTimes(1)
  })

  it('falha de rede devolve o cache', async () => {
    lista.mockResolvedValueOnce([PEROLA])
    await loadEquipments({ online: true })

    lista.mockRejectedValueOnce(new Error('Sem rede.'))

    const equipamentos = await loadEquipments({ online: true })

    expect(equipamentos).toEqual([PEROLA])
  })

  it('propaga 401', async () => {
    lista.mockRejectedValue({ status: 401 })

    await expect(loadEquipments({ online: true })).rejects.toEqual({ status: 401 })
  })

  it('atualiza a última leitura no cache depois de um registro', async () => {
    lista.mockResolvedValue([PEROLA])
    await loadEquipments({ online: true })

    await updateCachedEquipmentHourMeter(1, 2398)

    expect((await cachedEquipments())[0]?.current_hour_meter).toBe(2398)
  })

  it('não regride a última leitura no cache', async () => {
    lista.mockResolvedValue([PEROLA])
    await loadEquipments({ online: true })

    await updateCachedEquipmentHourMeter(1, 50)

    expect((await cachedEquipments())[0]?.current_hour_meter).toBe(100)
  })
})
