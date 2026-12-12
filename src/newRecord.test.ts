import { describe, expect, it } from 'vitest'
import { montarAbertura, nomeDoOperador } from './newRecord'
import type { Equipment, User } from './types'

const USER: User = {
  id: 7,
  name: '  João da Silva  ',
  email: 'joao@example.com',
  role: 'operador',
  is_active: true,
  avatar_url: null,
}

const EQUIPAMENTO: Equipment = {
  id: 1,
  short_code: '38A29FD7',
  code: 'Pérola',
  kind: 'maquina',
  model: 'Escavadeira',
  label: null,
  current_hour_meter: 100,
  is_active: true,
}

const CAMPOS = {
  recorded_on: '2026-12-09',
  recorded_at: '07:30',
  hour_meter: '00481 h 49',
  status: 'em_operacao',
  stop_started_on: '2026-12-09',
  stop_started_at: '07:30',
  stop_reason: '',
  return_forecast_at: '',
  location: ' Obra central ',
  fuel_liters: '10,5',
  notes: ' Tudo certo ',
}

function foto(): Blob {
  return new Blob(['foto'], { type: 'image/jpeg' })
}

describe('montagem da abertura', () => {
  it('usa o nome do usuário autenticado', () => {
    expect(nomeDoOperador(USER)).toBe('João da Silva')
  })

  it('monta o RecordInput com o operador da sessão', () => {
    const resultado = montarAbertura({
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: CAMPOS,
      precisaParada: false,
      fotoEquipamento: null,
      fotoVisor: foto(),
      origemHorimetro: 'ocr',
      equipmentsCachedAt: '2026-12-09T07:00:00Z',
    })

    expect(resultado.ok).toBe(true)

    if (resultado.ok) {
      expect(resultado.dados.operator_name).toBe('João da Silva')
      expect(resultado.dados.hour_meter).toBe(481.49)
      expect(resultado.dados.hour_meter_source).toBe('ocr')
      expect(resultado.dados.equipment_snapshot?.code).toBe('Pérola')
      expect(resultado.dados.equipment_cache_at).toBe('2026-12-09T07:00:00Z')
      expect(resultado.dados.location).toBe('Obra central')
      expect(resultado.dados.notes).toBe('Tudo certo')
    }
  })

  it('exige a foto do visor', () => {
    const resultado = montarAbertura({
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: CAMPOS,
      precisaParada: false,
      fotoEquipamento: null,
      fotoVisor: null,
      origemHorimetro: 'manual',
      equipmentsCachedAt: null,
    })

    expect(resultado.ok).toBe(false)
  })

  it('exige os dados da parada quando a situação é de parada', () => {
    const resultado = montarAbertura({
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: { ...CAMPOS, status: 'parada_defeito', stop_reason: '' },
      precisaParada: true,
      fotoEquipamento: null,
      fotoVisor: foto(),
      origemHorimetro: 'manual',
      equipmentsCachedAt: null,
    })

    expect(resultado.ok).toBe(false)
    if (!resultado.ok) {
      expect(resultado.erro).toMatch(/parada/i)
    }
  })
})
