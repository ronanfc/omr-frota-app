import { describe, expect, it } from 'vitest'
import {
  mergeDashboard,
  rotuloAtualizacao,
  rotuloSincronizacao,
} from './dashboard'
import type { OperationRecord, QueuedRecord } from './types'

function registro(
  uuid: string,
  userId: number,
  data: string,
  hora: string,
  extra: Partial<OperationRecord> = {},
): OperationRecord {
  return {
    client_uuid: uuid,
    user_id: userId,
    equipment_id: 1,
    recorded_on: data,
    recorded_at: hora,
    equipment_code: 'Pérola',
    operator_name: 'João',
    hour_meter: 10,
    status: 'em_operacao',
    needs_refueling: true,
    ...extra,
  }
}

function pendente(
  uuid: string,
  userId: number,
  data: string,
  hora: string,
  extra: Partial<QueuedRecord> = {},
): QueuedRecord {
  return {
    ...registro(uuid, userId, data, hora),
    sync_status: 'pending',
    close_sync_status: 'none',
    attempts: 0,
    last_error: null,
    created_at: `${data}T${hora}:00.000Z`,
    ...extra,
  }
}

describe('dashboard', () => {
  it('funde servidor e pendentes do mesmo usuário', () => {
    const lista = mergeDashboard({
      cached: [registro('a', 7, '2026-12-09', '08:00')],
      pending: [pendente('b', 7, '2026-12-09', '09:00')],
      userId: 7,
    })

    expect(lista.map((item) => item.client_uuid)).toEqual(['b', 'a'])
    expect(lista[0]?.sync_status).toBe('pending')
    expect(lista[1]?.sync_status).toBe('synced')
  })

  it('não mostra registros de outro usuário', () => {
    const lista = mergeDashboard({
      cached: [registro('a', 9, '2026-12-09', '08:00')],
      pending: [pendente('b', 9, '2026-12-09', '09:00')],
      userId: 7,
    })

    expect(lista).toEqual([])
  })

  it('deduplica pelo client_uuid e deixa o registro do servidor vencer', () => {
    const lista = mergeDashboard({
      cached: [
        registro('a', 7, '2026-12-09', '08:00', { status_label: 'Do servidor' }),
      ],
      pending: [
        pendente('a', 7, '2026-12-09', '08:00', { status_label: 'Local' }),
      ],
      userId: 7,
    })

    expect(lista).toHaveLength(1)
    expect(lista[0]?.status_label).toBe('Do servidor')
    expect(lista[0]?.sync_status).toBe('synced')
  })

  it('limita a cinco registros, do mais recente para o mais antigo', () => {
    const cached = Array.from({ length: 6 }, (_, indice) =>
      registro(`r${indice}`, 7, '2026-12-09', `0${indice}:00`),
    )

    const lista = mergeDashboard({ cached, userId: 7, limit: 5 })

    expect(lista).toHaveLength(5)
    expect(lista[0]?.recorded_at).toBe('05:00')
    expect(lista.at(-1)?.recorded_at).toBe('01:00')
  })

  it('ignora pendentes já marcados como sincronizados', () => {
    const lista = mergeDashboard({
      cached: [],
      pending: [
        pendente('a', 7, '2026-12-09', '08:00', { sync_status: 'synced' }),
      ],
      userId: 7,
    })

    expect(lista).toEqual([])
  })

  it('mostra o encerramento local pendente no lugar da versão aberta do servidor', () => {
    const lista = mergeDashboard({
      cached: [registro('a', 7, '2026-12-09', '08:00')],
      pending: [
        pendente('a', 7, '2026-12-09', '08:00', {
          sync_status: 'synced',
          closed_on: '2026-12-09',
          closed_at: '17:00',
          closing_hour_meter: 20,
          close_sync_status: 'pending',
        }),
      ],
      userId: 7,
    })

    expect(lista).toHaveLength(1)
    expect(lista[0]?.closed_on).toBe('2026-12-09')
    expect(lista[0]?.closing_hour_meter).toBe(20)
  })

  it('descreve a ação de sincronização com singular e plural', () => {
    expect(rotuloSincronizacao(0)).toBe('Tudo sincronizado')
    expect(rotuloSincronizacao(1)).toBe('Sincronizar 1 registro')
    expect(rotuloSincronizacao(3)).toBe('Sincronizar 3 registros')
    expect(rotuloSincronizacao(3, true)).toBe('Sincronizando…')
  })

  it('descreve o botão de atualização durante o carregamento', () => {
    expect(rotuloAtualizacao(false)).toBe('Atualizar')
    expect(rotuloAtualizacao(true)).toBe('Atualizando…')
  })
})
