import { beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { deleteDatabase, resetDatabaseConnection } from './db'
import {
  closeQueuedRecord,
  countPendingForUser,
  ensureLocalRecord,
  enqueueRecord,
  getRecord,
  listPendingForUser,
  listRecordsForUser,
  markClosed,
  markCreated,
  markError,
  markSynced,
  reconcileServerRecords,
} from './queue'
import type { OperationRecord, RecordInput } from './types'

const BASE: RecordInput = {
  equipment_id: 1,
  equipment_code: 'Pérola',
  recorded_on: '2026-12-09',
  recorded_at: '07:30',
  operator_name: 'João da Silva',
  hour_meter: 120.5,
  status: 'em_operacao',
  needs_refueling: true,
}

beforeEach(async () => {
  await deleteDatabase()
})

describe('fila offline', () => {
  it('grava no aparelho com dono e estado pendente antes do envio', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    expect(registro.client_uuid).toMatch(/^[0-9a-f-]{36}$/)
    expect(registro.user_id).toBe(7)
    expect(registro.sync_status).toBe('pending')

    const guardado = await getRecord(registro.client_uuid)
    expect(guardado?.equipment_code).toBe('Pérola')
    expect(await countPendingForUser(7)).toBe(1)
  })

  it('sobrevive ao fechamento e à reabertura do banco lógico', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    await resetDatabaseConnection()

    const lista = await listRecordsForUser(7)
    expect(lista).toHaveLength(1)
    expect(lista[0]?.client_uuid).toBe(registro.client_uuid)
  })

  it('separa os registros por usuário', async () => {
    await enqueueRecord(BASE, { userId: 7 })
    await enqueueRecord({ ...BASE, equipment_code: 'Ônix' }, { userId: 9 })

    expect(await listRecordsForUser(7)).toHaveLength(1)
    expect(await listRecordsForUser(9)).toHaveLength(1)
    expect((await listRecordsForUser(9))[0]?.equipment_code).toBe('Ônix')
    expect((await listPendingForUser(7))[0]?.user_id).toBe(7)
  })

  it('ordena do mais recente para o mais antigo', async () => {
    await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-08', recorded_at: '10:00' },
      { userId: 1 },
    )
    await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-09', recorded_at: '08:00' },
      { userId: 1 },
    )

    const lista = await listRecordsForUser(1)
    expect(lista[0]?.recorded_on).toBe('2026-12-09')
  })

  it('marca sincronizado e deixa de contar como pendente', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    const atualizado = await markSynced(registro.client_uuid, {
      id: 99,
      client_uuid: registro.client_uuid,
      user_id: 7,
      equipment_id: 1,
      recorded_on: '2026-12-09',
      recorded_at: '07:30',
      operator_name: 'João',
      hour_meter: 120.5,
      status: 'em_operacao',
    })

    expect(atualizado?.sync_status).toBe('synced')
    expect(atualizado?.server_id).toBe(99)
    expect(await countPendingForUser(7)).toBe(0)
  })

  it('marca erro, guarda o motivo e conta tentativas', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    await markError(registro.client_uuid, 'Servidor indisponível.')
    const atualizado = await markError(registro.client_uuid, 'Sem rede.')

    expect(atualizado?.sync_status).toBe('error')
    expect(atualizado?.attempts).toBe(2)
    expect(atualizado?.last_error).toBe('Sem rede.')
    expect(await countPendingForUser(7)).toBe(1)
  })

  it('recusa gravar sem usuário autenticado', async () => {
    await expect(
      enqueueRecord(BASE, { userId: 0 }),
    ).rejects.toThrow(/autenticado/i)
  })

  it('encerra localmente e mantém o encerramento pendente', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })
    await markSynced(registro.client_uuid, {
      id: 99,
      client_uuid: registro.client_uuid,
      user_id: 7,
      equipment_id: 1,
      recorded_on: '2026-12-09',
      recorded_at: '07:30',
      operator_name: 'João',
      hour_meter: 120.5,
      status: 'em_operacao',
    })

    const encerrado = await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    expect(encerrado?.closed_on).toBe('2026-12-09')
    expect(encerrado?.closing_hour_meter).toBe(150)
    expect(encerrado?.close_client_uuid).toBeTruthy()
    expect(encerrado?.close_sync_status).toBe('pending')
    expect(await countPendingForUser(7)).toBe(1)

    const sincronizado = await markClosed(registro.client_uuid, {
      ...(encerrado as NonNullable<typeof encerrado>),
      id: 99,
    })

    expect(sincronizado?.close_sync_status).toBe('synced')
    expect(await countPendingForUser(7)).toBe(0)
  })

  it('preserva as respostas de abastecimento da abertura e do encerramento', async () => {
    const registro = await enqueueRecord(
      { ...BASE, needs_refueling: false, fuel_liters: null },
      { userId: 7 },
    )

    expect(registro.needs_refueling).toBe(false)
    expect(registro.fuel_liters).toBeNull()

    const encerrado = await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: true,
      closing_fuel_liters: 8,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    expect(encerrado?.needs_refueling).toBe(false)
    expect(encerrado?.closing_needs_refueling).toBe(true)
    expect(encerrado?.closing_fuel_liters).toBe(8)
  })

  it('não encerra duas vezes o mesmo registro', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    await expect(
      closeQueuedRecord(registro.client_uuid, {
        closed_on: '2026-12-10',
        closed_at: '18:00',
        closing_hour_meter: 200,
        closing_hour_meter_source: 'manual',
        closing_needs_refueling: false,
        closing_hour_meter_photo_blob: new Blob(['fim2'], { type: 'image/jpeg' }),
      }),
    ).resolves.toBeNull()
  })

  it('importa um registro aberto do servidor para poder encerrar', async () => {
    const doServidor: OperationRecord = {
      id: 42,
      client_uuid: 'uuid-do-servidor',
      user_id: 7,
      equipment_id: 1,
      equipment_code: 'Pérola',
      recorded_on: '2026-12-09',
      recorded_at: '07:30',
      operator_name: 'João',
      hour_meter: 120.5,
      status: 'em_operacao',
      needs_refueling: true,
      fuel_liters: 12.5,
    }

    const local = await ensureLocalRecord(doServidor, 7)

    expect(local.server_id).toBe(42)
    expect(local.sync_status).toBe('synced')
    expect(local.close_sync_status).toBe('none')
    expect(local.needs_refueling).toBe(true)
    expect(local.fuel_liters).toBe(12.5)
    expect(await getRecord('uuid-do-servidor')).not.toBeNull()
  })

  it('não duplica um registro que já existe no aparelho', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    const local = await ensureLocalRecord(
      {
        id: 99,
        ...BASE,
        client_uuid: registro.client_uuid,
        user_id: 7,
      },
      7,
    )

    expect(local.sync_status).toBe('pending')
    expect(await listRecordsForUser(7)).toHaveLength(1)
  })

  it('importa um registro reativo do dashboard sem quebrar o IndexedDB', async () => {
    const reativo = reactive<OperationRecord>({
      id: 43,
      client_uuid: 'uuid-reativo',
      user_id: 7,
      equipment_id: 1,
      equipment: {
        id: 1,
        code: 'Pérola',
        kind: 'maquina',
        model: 'Escavadeira',
      },
      recorded_on: '2026-12-09',
      recorded_at: '07:30',
      operator_name: 'João',
      hour_meter: 120.5,
      status: 'em_operacao',
    })

    const local = await ensureLocalRecord(reativo, 7)

    expect(local.server_id).toBe(43)
    expect(local.equipment?.code).toBe('Pérola')
    expect(await getRecord('uuid-reativo')).not.toBeNull()
  })

  it('reconcilia o histórico local quando o servidor encerrou o registro', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })
    await markSynced(registro.client_uuid, {
      id: 99,
      client_uuid: registro.client_uuid,
      user_id: 7,
      equipment_id: 1,
      recorded_on: BASE.recorded_on,
      recorded_at: BASE.recorded_at,
      operator_name: 'João',
      hour_meter: 120.5,
      status: 'em_operacao',
    })

    await reconcileServerRecords(
      [
        {
          id: 99,
          client_uuid: registro.client_uuid,
          user_id: 7,
          equipment_id: 1,
          recorded_on: BASE.recorded_on,
          recorded_at: BASE.recorded_at,
          operator_name: 'João',
          hour_meter: 120.5,
          status: 'em_operacao',
          closed_on: '2026-12-11',
          closed_at: '17:00',
          closing_hour_meter: 2398,
          closing_hour_meter_source: 'ocr',
          needs_refueling: true,
          fuel_liters: 12.5,
          closing_needs_refueling: false,
          closing_fuel_liters: null,
        },
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.closed_on).toBe('2026-12-11')
    expect(local?.closing_hour_meter).toBe(2398)
    expect(local?.needs_refueling).toBe(true)
    expect(local?.fuel_liters).toBe(12.5)
    expect(local?.closing_needs_refueling).toBe(false)
    expect(local?.closing_fuel_liters).toBeNull()
    expect(local?.close_sync_status).toBe('synced')
    expect(await countPendingForUser(7)).toBe(0)
  })

  it('não desfaz um encerramento local ainda pendente', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })
    await markSynced(registro.client_uuid, {
      id: 99,
      client_uuid: registro.client_uuid,
      user_id: 7,
      equipment_id: 1,
      recorded_on: BASE.recorded_on,
      recorded_at: BASE.recorded_at,
      operator_name: 'João',
      hour_meter: 120.5,
      status: 'em_operacao',
    })
    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: true,
      closing_fuel_liters: 7.5,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    await reconcileServerRecords(
      [
        {
          id: 99,
          client_uuid: registro.client_uuid,
          user_id: 7,
          equipment_id: 1,
          recorded_on: BASE.recorded_on,
          recorded_at: BASE.recorded_at,
          operator_name: 'João',
          hour_meter: 120.5,
          status: 'em_operacao',
          needs_refueling: true,
          closed_on: null,
        },
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.closed_on).toBe('2026-12-09')
    expect(local?.closing_hour_meter).toBe(150)
    expect(local?.closing_needs_refueling).toBe(true)
    expect(local?.closing_fuel_liters).toBe(7.5)
    expect(local?.close_sync_status).toBe('pending')
  })

  it('remove do aparelho um registro sincronizado apagado no servidor', async () => {
    const registro = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-11', recorded_at: '20:28' },
      { userId: 7 },
    )
    await markSynced(registro.client_uuid, {
      id: 999,
      client_uuid: registro.client_uuid,
      user_id: 7,
      equipment_id: 1,
      recorded_on: '2026-12-11',
      recorded_at: '20:28',
      operator_name: 'João',
      hour_meter: 2398,
      status: 'em_operacao',
    })

    await reconcileServerRecords(
      [
        {
          id: 2,
          client_uuid: 'outro-registro',
          user_id: 7,
          equipment_id: 2,
          recorded_on: '2026-12-11',
          recorded_at: '09:00',
          operator_name: 'João',
          hour_meter: 200,
          status: 'em_operacao',
          closed_on: '2026-12-11',
          closed_at: '20:56',
          closing_hour_meter: 481,
        },
      ],
      7,
    )

    expect(await getRecord(registro.client_uuid)).toBeNull()
  })

  it('espelha no aparelho um registro que só existe no servidor', async () => {
    await reconcileServerRecords(
      [
        {
          id: 77,
          client_uuid: 'uuid-servidor-espelho',
          user_id: 7,
          equipment_id: 2,
          equipment_code: 'Ametista',
          recorded_on: '2026-12-11',
          recorded_at: '09:00',
          operator_name: 'João',
          hour_meter: 200,
          status: 'em_operacao',
          closed_on: '2026-12-11',
          closed_at: '20:56',
          closing_hour_meter: 481,
        },
      ],
      7,
    )

    const local = await getRecord('uuid-servidor-espelho')

    expect(local?.server_id).toBe(77)
    expect(local?.sync_status).toBe('synced')
    expect(local?.closed_on).toBe('2026-12-11')
    expect(local?.closing_hour_meter).toBe(481)
  })

  it('devolve para a fila um registro sincronizado sem id do servidor', async () => {
    const registro = await enqueueRecord(
      {
        ...BASE,
        equipment_code: 'Ametista',
        recorded_on: '2026-12-11',
        recorded_at: '20:28',
      },
      { userId: 7 },
    )
    await markCreated(registro.client_uuid, null)

    await reconcileServerRecords(
      [
        {
          id: 2,
          client_uuid: 'outro-registro',
          user_id: 7,
          equipment_id: 2,
          recorded_on: '2026-12-11',
          recorded_at: '09:00',
          operator_name: 'João',
          hour_meter: 200,
          status: 'em_operacao',
          closed_on: '2026-12-11',
          closed_at: '20:56',
          closing_hour_meter: 481,
        },
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.sync_status).toBe('pending')
    expect(local?.server_id).toBeNull()
    expect(await countPendingForUser(7)).toBeGreaterThanOrEqual(1)
  })

  it('não vincula registros pelo nome do equipamento', async () => {
    const local = await enqueueRecord(
      {
        ...BASE,
        equipment_code: 'Pérola',
        recorded_on: '2026-12-11',
        recorded_at: '20:28',
      },
      { userId: 7 },
    )

    await reconcileServerRecords(
      [
        {
          id: 88,
          client_uuid: 'outro-uuid',
          user_id: 7,
          equipment_id: 1,
          equipment_code: 'Pérola',
          recorded_on: '2026-12-11',
          recorded_at: '09:00',
          operator_name: 'João',
          hour_meter: 100,
          status: 'em_operacao',
        },
      ],
      7,
    )

    expect(await getRecord(local.client_uuid)).not.toBeNull()
    expect(await getRecord('outro-uuid')).not.toBeNull()
  })
})

function registroServidor(
  clientUuid: string,
  sobrescritas: Partial<OperationRecord> = {},
): OperationRecord {
  return {
    id: 100,
    client_uuid: clientUuid,
    user_id: 7,
    equipment_id: 1,
    equipment_code: 'Pérola',
    recorded_on: '2026-12-20',
    recorded_at: '08:00',
    operator_name: 'João da Silva',
    hour_meter: 120.5,
    status: 'em_operacao',
    needs_refueling: true,
    ...sobrescritas,
  }
}

describe('reconciliação do histórico local', () => {
  it('atualiza registro aberto sincronizado com os dados alterados no servidor', async () => {
    const registro = await enqueueRecord(
      {
        ...BASE,
        recorded_on: '2026-12-20',
        recorded_at: '08:00',
        location: 'Fazenda A',
        notes: 'Antigo',
      },
      { userId: 7 },
    )
    await markSynced(registro.client_uuid, registroServidor(registro.client_uuid))

    await reconcileServerRecords(
      [
        registroServidor(registro.client_uuid, {
          hour_meter: 130,
          status: 'parada_defeito',
          status_label: 'Parada por defeito',
          stop_reason: 'falha_mecanica',
          stop_started_on: '2026-12-20',
          stop_started_at: '09:00',
          location: 'Fazenda B',
          notes: 'Atualizado no painel',
          needs_refueling: false,
          closed_on: null,
        }),
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.status).toBe('parada_defeito')
    expect(local?.stop_reason).toBe('falha_mecanica')
    expect(local?.location).toBe('Fazenda B')
    expect(local?.notes).toBe('Atualizado no painel')
    expect(local?.hour_meter).toBe(130)
    expect(local?.needs_refueling).toBe(false)
    expect(local?.closed_on).toBeNull()
    expect(local?.sync_status).toBe('synced')
    expect(local?.close_sync_status).toBe('none')
    expect(await countPendingForUser(7)).toBe(0)
  })

  it('atualiza registro encerrado alterado no servidor sem mudar o encerramento', async () => {
    const registro = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-20', recorded_at: '08:00' },
      { userId: 7 },
    )
    await markSynced(registro.client_uuid, registroServidor(registro.client_uuid))
    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-20',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })
    await markClosed(
      registro.client_uuid,
      registroServidor(registro.client_uuid, { closed_on: '2026-12-20' }),
    )

    await reconcileServerRecords(
      [
        registroServidor(registro.client_uuid, {
          closed_on: '2026-12-20',
          closed_at: '17:00',
          closing_hour_meter: 150,
          closing_hour_meter_source: 'manual',
          closing_needs_refueling: false,
          status: 'disponivel',
          location: 'Fazenda C',
          notes: 'Alterado no painel',
        }),
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.status).toBe('disponivel')
    expect(local?.location).toBe('Fazenda C')
    expect(local?.notes).toBe('Alterado no painel')
    expect(local?.closed_on).toBe('2026-12-20')
    expect(local?.closed_at).toBe('17:00')
    expect(local?.closing_hour_meter).toBe(150)
    expect(local?.close_sync_status).toBe('synced')
  })

  it('preserva criação local pendente mesmo quando o uuid aparece no servidor', async () => {
    const registro = await enqueueRecord(
      {
        ...BASE,
        equipment_code: 'Pérola',
        recorded_on: '2026-12-20',
        recorded_at: '08:00',
        photo_blob: new Blob(['equipamento'], { type: 'image/jpeg' }),
      },
      { userId: 7 },
    )
    await markError(registro.client_uuid, 'Sem rede.')

    await reconcileServerRecords(
      [
        registroServidor(registro.client_uuid, {
          id: 555,
          equipment_code: 'Outro',
          status: 'disponivel',
        }),
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.sync_status).toBe('error')
    expect(local?.last_error).toBe('Sem rede.')
    expect(local?.equipment_code).toBe('Pérola')
    expect(local?.status).toBe('em_operacao')
    expect(local?.server_id ?? null).toBeNull()
    expect(local?.photo_blob).toBeInstanceOf(Blob)
  })

  it('preserva blobs de foto e snapshot do equipamento ao aplicar o servidor', async () => {
    const registro = await enqueueRecord(
      {
        ...BASE,
        recorded_on: '2026-12-20',
        recorded_at: '08:00',
        photo_blob: new Blob(['equipamento'], { type: 'image/jpeg' }),
        hour_meter_photo_blob: new Blob(['visor'], { type: 'image/jpeg' }),
        equipment_snapshot: {
          code: 'Pérola',
          kind: 'maquina',
          model: 'Escavadeira',
          label: 'Pérola',
          is_active: true,
        },
        equipment_cache_at: '2026-12-20T06:00:00Z',
      },
      { userId: 7 },
    )
    await markSynced(registro.client_uuid, registroServidor(registro.client_uuid))

    await reconcileServerRecords(
      [
        registroServidor(registro.client_uuid, {
          notes: 'Novo no servidor',
        }),
      ],
      7,
    )

    const local = await getRecord(registro.client_uuid)

    expect(local?.notes).toBe('Novo no servidor')
    expect(local?.photo_blob).toBeInstanceOf(Blob)
    expect(local?.hour_meter_photo_blob).toBeInstanceOf(Blob)
    expect(local?.equipment_snapshot?.code).toBe('Pérola')
    expect(local?.equipment_cache_at).toBe('2026-12-20T06:00:00Z')
  })

  it('mantém cópia sincronizada mais antiga que a janela carregada', async () => {
    const antigo = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-19', recorded_at: '08:00' },
      { userId: 7 },
    )
    await markSynced(antigo.client_uuid, registroServidor(antigo.client_uuid, { id: 10 }))

    await reconcileServerRecords(
      [registroServidor('uuid-novo', { id: 20 })],
      7,
    )

    expect(await getRecord(antigo.client_uuid)).not.toBeNull()
  })

  it('com a última página carregada remove sincronizados ausentes da conta inteira', async () => {
    const antigo = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-19', recorded_at: '08:00' },
      { userId: 7 },
    )
    await markSynced(antigo.client_uuid, registroServidor(antigo.client_uuid, { id: 10 }))
    const pendente = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-18', recorded_at: '08:00' },
      { userId: 7 },
    )

    await reconcileServerRecords(
      [registroServidor('uuid-novo', { id: 20 })],
      7,
      { ultimaPagina: true },
    )

    expect(await getRecord(antigo.client_uuid)).toBeNull()
    expect(await getRecord(pendente.client_uuid)).not.toBeNull()
  })

  it('página vazia remove sincronizados e mantém pendentes', async () => {
    const sincronizado = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-20', recorded_at: '08:00' },
      { userId: 7 },
    )
    await markSynced(
      sincronizado.client_uuid,
      registroServidor(sincronizado.client_uuid, { id: 10 }),
    )
    const pendente = await enqueueRecord(
      { ...BASE, recorded_on: '2026-12-20', recorded_at: '09:00' },
      { userId: 7 },
    )

    await reconcileServerRecords([], 7)

    expect(await getRecord(sincronizado.client_uuid)).not.toBeNull()
    expect(await getRecord(pendente.client_uuid)).not.toBeNull()

    await reconcileServerRecords([], 7, { ultimaPagina: true })

    expect(await getRecord(sincronizado.client_uuid)).toBeNull()
    expect(await getRecord(pendente.client_uuid)).not.toBeNull()
  })
})
