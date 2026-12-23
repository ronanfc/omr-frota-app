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
  notes: ' Tudo certo ',
}

const ABASTECIMENTO = {
  needs_refueling: true,
  fuel_liters: 10.5,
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
      abastecimento: ABASTECIMENTO,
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
      expect(resultado.dados.needs_refueling).toBe(true)
      expect(resultado.dados.fuel_liters).toBe(10.5)
      expect(resultado.dados.notes).toBe('Tudo certo')
    }
  })

  it('exige a foto do visor', () => {
    const resultado = montarAbertura({
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: CAMPOS,
      precisaParada: false,
      abastecimento: ABASTECIMENTO,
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
      abastecimento: ABASTECIMENTO,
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

  it('exige a resposta de abastecimento', () => {
    const base = {
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: CAMPOS,
      precisaParada: false,
      fotoEquipamento: null,
      fotoVisor: foto(),
      origemHorimetro: 'manual' as const,
      equipmentsCachedAt: null,
    }

    for (const abastecimento of [null, { needs_refueling: null, fuel_liters: null }]) {
      const resultado = montarAbertura({ ...base, abastecimento })

      expect(resultado.ok).toBe(false)
      if (!resultado.ok) {
        expect(resultado.erro).toMatch(/abastecimento/i)
      }
    }
  })

  it('grava resposta Não com litros nulos mesmo se houver valor residual', () => {
    const resultado = montarAbertura({
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: CAMPOS,
      precisaParada: false,
      abastecimento: { needs_refueling: false, fuel_liters: 10 },
      fotoEquipamento: null,
      fotoVisor: foto(),
      origemHorimetro: 'manual',
      equipmentsCachedAt: null,
    })

    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados.needs_refueling).toBe(false)
      expect(resultado.dados.fuel_liters).toBeNull()
    }
  })

  it('aceita Sim com litros opcionais em branco', () => {
    const resultado = montarAbertura({
      user: USER,
      equipamento: EQUIPAMENTO,
      campos: CAMPOS,
      precisaParada: false,
      abastecimento: { needs_refueling: true, fuel_liters: null },
      fotoEquipamento: null,
      fotoVisor: foto(),
      origemHorimetro: 'manual',
      equipmentsCachedAt: null,
    })

    expect(resultado.ok).toBe(true)
    if (resultado.ok) {
      expect(resultado.dados.needs_refueling).toBe(true)
      expect(resultado.dados.fuel_liters).toBeNull()
    }
  })
})
