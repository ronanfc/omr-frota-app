import { describe, expect, it } from 'vitest'
import { recordsToCsv } from './csv'
import type { OperationRecord } from './types'

const REGISTRO: OperationRecord = {
  client_uuid: 'a',
  user_id: 1,
  equipment_id: 1,
  equipment_code: 'Pérola',
  recorded_on: '2026-12-09',
  recorded_at: '07:30',
  operator_name: 'João da Silva',
  hour_meter: 120.5,
  status: 'em_operacao',
  status_label: 'Em operação',
  location: 'Obra Centro',
  needs_refueling: true,
  fuel_liters: 10.25,
  notes: 'Tudo certo',
  sync_status: 'synced',
}

describe('CSV', () => {
  it('começa com BOM e usa ponto e vírgula', () => {
    const csv = recordsToCsv([REGISTRO])

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv.split('\r\n')[0]).toContain('Equipamento;Data;Hora')
  })

  it('formata data e números no padrão brasileiro', () => {
    const csv = recordsToCsv([REGISTRO])

    expect(csv).toContain('09/12/2026')
    expect(csv).toContain('120,5')
    expect(csv).toContain('10,25')
    expect(csv).toContain('Sincronizado')
  })

  it('escapa aspas, ponto e vírgula e quebra de linha', () => {
    const csv = recordsToCsv([
      {
        ...REGISTRO,
        notes: 'Disse "ok"; depois\nvoltou',
      },
    ])

    expect(csv).toContain('"Disse ""ok""; depois\nvoltou"')
  })

  it('neutraliza fórmulas do Excel', () => {
    const csv = recordsToCsv([{ ...REGISTRO, location: '=HYPERLINK("x")' }])

    expect(csv).toContain("'=HYPERLINK")
  })

  it('exporta apenas os registros do usuário informado', () => {
    const csv = recordsToCsv(
      [
        REGISTRO,
        {
          ...REGISTRO,
          client_uuid: 'b',
          user_id: 2,
          equipment_code: 'Ônix',
        },
      ],
      { userId: 1 },
    )

    expect(csv).toContain('Pérola')
    expect(csv).not.toContain('Ônix')
  })

  it('mostra o estado de envio de cada registro', () => {
    const csv = recordsToCsv([
      { ...REGISTRO, sync_status: 'pending' },
      { ...REGISTRO, client_uuid: 'c', sync_status: 'error' },
    ])

    expect(csv).toContain('Pendente')
    expect(csv).toContain('Erro no envio')
  })

  it('mostra abertura, encerramento, origem e aviso de cache', () => {
    const csv = recordsToCsv([
      {
        ...REGISTRO,
        hour_meter_source: 'ocr',
        closed_on: '2026-12-09',
        closed_at: '17:00',
        closing_hour_meter: 150.75,
        closing_hour_meter_source: 'manual',
        cache_warning: 'Lista desatualizada.',
      },
    ])

    expect(csv).toContain('Encerrado')
    expect(csv).toContain('09/12/2026 17:00')
    expect(csv).toContain('150,75')
    expect(csv).toContain('OCR')
    expect(csv).toContain('Manual')
    expect(csv).toContain('Lista desatualizada.')
  })

  it('exporta respostas e litros de abastecimento da abertura e do encerramento', () => {
    const csv = recordsToCsv([
      {
        ...REGISTRO,
        needs_refueling: false,
        fuel_liters: null,
        closed_on: '2026-12-09',
        closed_at: '17:00',
        closing_needs_refueling: true,
        closing_fuel_liters: 8.5,
      },
    ])
    const [cabecalho, linha] = csv
      .replace('\uFEFF', '')
      .split('\r\n')

    expect(cabecalho).toContain('Necessita de abastecimento (abertura)')
    expect(cabecalho).toContain('Abastecimento (abertura) (L)')
    expect(cabecalho).toContain('Necessita de abastecimento (encerramento)')
    expect(cabecalho).toContain('Abastecimento (encerramento) (L)')
    expect(linha).toContain(';Não;;')
    expect(linha).toContain(';Sim;8,5;')
  })
})
