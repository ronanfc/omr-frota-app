import { describe, expect, it } from 'vitest'
import {
  REGISTROS_POR_PAGINA,
  deveMostrarCarregarMais,
  horaCurta,
  montarListaHistorico,
  montarListaLocal,
  rotuloAtualizar,
  rotuloCarregarMais,
} from './history'
import type { QueuedRecord } from './types'

function registro(
  indice: number,
  sobrescritas: Partial<QueuedRecord> = {},
): QueuedRecord {
  return {
    client_uuid: `uuid-${indice}`,
    user_id: 7,
    equipment_id: 1,
    equipment_code: `Equipamento ${indice}`,
    recorded_on: '2026-12-20',
    recorded_at: String(indice).padStart(2, '0') + ':00',
    operator_name: 'João',
    hour_meter: 100 + indice,
    status: 'em_operacao',
    needs_refueling: false,
    sync_status: 'synced',
    close_sync_status: 'none',
    attempts: 0,
    last_error: null,
    created_at: '2026-12-20T07:00:00Z',
    server_id: 100 + indice,
    ...sobrescritas,
  }
}

describe('histórico: montagem da lista', () => {
  it('mostra a janela do servidor mais os pendentes locais, sem duplicar', () => {
    const locais = [
      registro(3),
      registro(2),
      registro(1),
      registro(4, { sync_status: 'pending', server_id: null }),
      registro(5, {
        closed_on: '2026-12-20',
        close_sync_status: 'pending',
      }),
    ]
    const janelaUuids = new Set(['uuid-1', 'uuid-2', 'uuid-3'])

    const lista = montarListaHistorico({ locais, janelaUuids })

    expect(lista.map((item) => item.client_uuid)).toEqual([
      'uuid-5',
      'uuid-4',
      'uuid-3',
      'uuid-2',
      'uuid-1',
    ])
  })

  it('mantém uma única vez o pendente cujo uuid também está na janela', () => {
    const local = registro(1, { sync_status: 'pending', server_id: null })
    const lista = montarListaHistorico({
      locais: [local],
      janelaUuids: new Set(['uuid-1']),
    })

    expect(lista).toHaveLength(1)
    expect(lista[0]?.sync_status).toBe('pending')
  })

  it('não mostra sincronizados mais antigos fora da janela carregada', () => {
    const locais = [registro(1), registro(2), registro(3)]
    const lista = montarListaHistorico({
      locais,
      janelaUuids: new Set(['uuid-1', 'uuid-2']),
    })

    expect(lista.map((item) => item.client_uuid)).toEqual(['uuid-2', 'uuid-1'])
  })

  it('no modo local mostra todos os registros do aparelho, mesmo passando de 20', () => {
    const locais = Array.from({ length: REGISTROS_POR_PAGINA + 5 }, (_, i) =>
      registro(i + 1),
    )

    const lista = montarListaLocal(locais)

    expect(lista).toHaveLength(25)
    expect(lista[0]?.client_uuid).toBe('uuid-25')
    expect(lista[24]?.client_uuid).toBe('uuid-1')
  })
})

describe('histórico: botões e rótulos', () => {
  it('mostra Carregar mais só quando há próximas páginas e há conexão', () => {
    expect(
      deveMostrarCarregarMais({
        paginasCarregadas: 1,
        ultimaPagina: 3,
        mostrandoLocal: false,
      }),
    ).toBe(true)

    expect(
      deveMostrarCarregarMais({
        paginasCarregadas: 3,
        ultimaPagina: 3,
        mostrandoLocal: false,
      }),
    ).toBe(false)

    expect(
      deveMostrarCarregarMais({
        paginasCarregadas: 1,
        ultimaPagina: 3,
        mostrandoLocal: true,
      }),
    ).toBe(false)
  })

  it('formata o horário local e os rótulos de carregamento', () => {
    const iso = '2026-12-28T14:05:00'
    const esperado = new Date(iso).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })

    expect(horaCurta(iso)).toBe(esperado)
    expect(horaCurta(null)).toBe('')
    expect(rotuloAtualizar(false)).toBe('Atualizar')
    expect(rotuloAtualizar(true)).toBe('Atualizando…')
    expect(rotuloCarregarMais(false)).toBe('Carregar mais')
    expect(rotuloCarregarMais(true)).toBe('Carregando…')
  })
})
