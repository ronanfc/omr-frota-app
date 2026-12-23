import { describe, expect, it } from 'vitest'
import {
  buildCacheWarning,
  snapshotEquipment,
} from './cacheWarning'
import type { Equipment, QueuedRecord } from './types'

const PEROLA: Equipment = {
  id: 1,
  short_code: '38A29FD7',
  code: 'Pérola',
  kind: 'maquina',
  model: 'Escavadeira',
  label: 'Frente de serviço',
  current_hour_meter: 100,
  is_active: true,
}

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
    equipment_snapshot: snapshotEquipment(PEROLA),
    equipment_cache_at: '2026-12-09T07:00:00Z',
    ...sobrescritas,
  }
}

describe('aviso de cache', () => {
  it('não gera aviso quando o snapshot coincide', () => {
    expect(buildCacheWarning(registro(), [PEROLA])).toBeNull()
  })

  it('avisa quando a abertura é menor que a última leitura do equipamento', () => {
    const aviso = buildCacheWarning(registro(), [
      { ...PEROLA, current_hour_meter: 999 },
    ])

    expect(aviso).toContain('menor')
    expect(aviso).toContain('999')
  })

  it('não avisa quando a abertura é igual ou maior', () => {
    expect(
      buildCacheWarning(registro({ hour_meter: 999 }), [
        { ...PEROLA, current_hour_meter: 999 },
      ]),
    ).toBeNull()

    expect(
      buildCacheWarning(registro({ hour_meter: 1000 }), [
        { ...PEROLA, current_hour_meter: 999 },
      ]),
    ).toBeNull()
  })

  it('não compara a abertura de um registro que já existe no servidor', () => {
    expect(
      buildCacheWarning(registro({ server_id: 10 }), [
        { ...PEROLA, current_hour_meter: 999 },
      ]),
    ).toBeNull()
  })

  it('combina o aviso de cadastro com a leitura menor', () => {
    const aviso = buildCacheWarning(registro(), [
      { ...PEROLA, model: 'Escavadeira nova', current_hour_meter: 999 },
    ])

    expect(aviso).toContain('haviam mudado')
    expect(aviso).toContain('menor')
  })

  it('gera aviso quando o modelo muda', () => {
    const aviso = buildCacheWarning(registro(), [
      { ...PEROLA, model: 'Escavadeira nova' },
    ])

    expect(aviso).toContain('Pérola')
    expect(aviso).toContain('haviam mudado')
  })

  it('gera aviso quando o equipamento sai da lista', () => {
    const aviso = buildCacheWarning(registro(), [])

    expect(aviso).toContain('não estava mais na lista ativa')
  })

  it('não gera aviso sem snapshot', () => {
    expect(
      buildCacheWarning(registro({ equipment_snapshot: null }), []),
    ).toBeNull()
  })
})
