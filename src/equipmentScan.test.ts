import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cachedEquipments, loadEquipments } from './equipments'
import {
  encontrarEquipamento,
  encontrarRegistroAberto,
  resolveEquipmentScan,
} from './equipmentScan'
import type { Equipment, QueuedRecord } from './types'

vi.mock('./equipments', () => ({
  cachedEquipments: vi.fn(),
  loadEquipments: vi.fn(),
}))

const cache = vi.mocked(cachedEquipments)
const atualizar = vi.mocked(loadEquipments)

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

const ONIX: Equipment = {
  id: 2,
  short_code: 'A1B2C3D4',
  code: 'Ônix',
  kind: 'caminhao',
  model: 'Caminhão',
  label: null,
  current_hour_meter: 50,
  is_active: true,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('resolução do QR', () => {
  it('encontra pelo código, sem diferenciar caixa', () => {
    expect(encontrarEquipamento([PEROLA, ONIX], '38a29fd7')?.code).toBe('Pérola')
  })

  it('retorna nulo quando o código não existe', () => {
    expect(encontrarEquipamento([PEROLA], 'FFFFFFFF')).toBeNull()
  })

  it('rejeita payload inválido', async () => {
    await expect(
      resolveEquipmentScan('38A29FD7', { online: true }),
    ).resolves.toEqual({ status: 'invalido' })
    expect(cache).not.toHaveBeenCalled()
  })

  it('resolve no cache sem chamar a API', async () => {
    cache.mockResolvedValue([PEROLA])

    const resultado = await resolveEquipmentScan(
      'OMR-FROTA:38A29FD7-Pérola',
      { online: true },
    )

    expect(resultado.status).toBe('achado')
    expect(resultado.equipment?.code).toBe('Pérola')
    expect(atualizar).not.toHaveBeenCalled()
  })

  it('offline e fora do cache retorna nao_encontrado_offline', async () => {
    cache.mockResolvedValue([])

    const resultado = await resolveEquipmentScan(
      'OMR-FROTA:38A29FD7-Pérola',
      { online: false },
    )

    expect(resultado.status).toBe('nao_encontrado_offline')
    expect(atualizar).not.toHaveBeenCalled()
  })

  it('online atualiza a lista e encontra o equipamento', async () => {
    cache.mockResolvedValue([])
    atualizar.mockResolvedValue([PEROLA])

    const resultado = await resolveEquipmentScan(
      'OMR-FROTA:38A29FD7-Pérola',
      { online: true },
    )

    expect(resultado.status).toBe('achado')
    expect(resultado.equipment?.code).toBe('Pérola')
    expect(atualizar).toHaveBeenCalledWith({ online: true })
  })

  it('online atualiza e continua sem encontrar', async () => {
    cache.mockResolvedValue([])
    atualizar.mockResolvedValue([ONIX])

    const resultado = await resolveEquipmentScan(
      'OMR-FROTA:38A29FD7-Pérola',
      { online: true },
    )

    expect(resultado.status).toBe('nao_encontrado_online')
  })

  it('cache antigo sem short_code não resolve', async () => {
    cache.mockResolvedValue([
      { ...PEROLA, short_code: undefined as unknown as string },
    ])

    const resultado = await resolveEquipmentScan(
      'OMR-FROTA:38A29FD7-Pérola',
      { online: false },
    )

    expect(resultado.status).toBe('nao_encontrado_offline')
  })

  it('propaga 401 na atualização da lista', async () => {
    cache.mockResolvedValue([])
    atualizar.mockRejectedValue({ status: 401 })

    await expect(
      resolveEquipmentScan('OMR-FROTA:38A29FD7-Pérola', { online: true }),
    ).rejects.toEqual({ status: 401 })
  })
})

describe('registro aberto', () => {
  function registro(sobrescritas: Partial<QueuedRecord> = {}): QueuedRecord {
    return {
      client_uuid: 'x',
      user_id: 7,
      equipment_id: 1,
      equipment_code: 'Pérola',
      recorded_on: '2026-12-09',
      recorded_at: '07:30',
      operator_name: 'João',
      hour_meter: 100,
      status: 'em_operacao',
      needs_refueling: true,
      sync_status: 'pending',
      close_sync_status: 'none',
      attempts: 0,
      last_error: null,
      created_at: '2026-12-09T07:30:00Z',
      ...sobrescritas,
    }
  }

  it('encontra o registro aberto do equipamento', () => {
    const aberto = registro()
    const encerrado = registro({ client_uuid: 'y', closed_on: '2026-12-09' })

    expect(encontrarRegistroAberto([encerrado, aberto], 1)?.client_uuid).toBe('x')
  })

  it('ignora registro de outro equipamento', () => {
    expect(encontrarRegistroAberto([registro()], 2)).toBeNull()
  })

  it('ignora registro encerrado', () => {
    expect(
      encontrarRegistroAberto([registro({ closed_on: '2026-12-09' })], 1),
    ).toBeNull()
  })
})
