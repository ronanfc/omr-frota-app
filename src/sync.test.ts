import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, closeRecord, createRecord } from './api'
import { limparCredenciais } from './credentials'
import { deleteDatabase } from './db'
import { loadEquipments } from './equipments'
import {
  closeQueuedRecord,
  enqueueRecord,
  getRecord,
  listPendingForUser,
  listRecordsForUser,
} from './queue'
import { clearSession, getSession, saveSession } from './settings'
import { syncPending } from './sync'
import type { Equipment, OperationRecord, RecordInput, User } from './types'

vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>()

  return {
    ...original,
    createRecord: vi.fn(),
    closeRecord: vi.fn(),
  }
})

vi.mock('./equipments', async (importOriginal) => {
  const original = await importOriginal<typeof import('./equipments')>()
  return {
    ...original,
    loadEquipments: vi.fn(),
  }
})

const enviar = vi.mocked(createRecord)
const fechar = vi.mocked(closeRecord)
const atualizarEquipamentos = vi.mocked(loadEquipments)

function erroContaInativa(
  mensagem = 'Conta desativada. Procure o administrador.',
): ApiError {
  return new ApiError(mensagem, 401, null, true)
}

const USUARIO: User = {
  id: 7,
  name: 'Operador',
  email: 'operador@example.com',
  role: 'operador',
  is_active: true,
  avatar_url: null,
}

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

function resposta(id: number): OperationRecord {
  return {
    id,
    client_uuid: 'x',
    user_id: 7,
    equipment_id: 1,
    recorded_on: '2026-12-09',
    recorded_at: '07:30',
    operator_name: 'João',
    hour_meter: 120.5,
    status: 'em_operacao',
    needs_refueling: true,
  }
}

beforeEach(async () => {
  await deleteDatabase()
  vi.clearAllMocks()
})

describe('sincronização', () => {
  it('envia somente os registros do usuário autenticado', async () => {
    enviar.mockResolvedValue(resposta(10))

    await enqueueRecord(BASE, { userId: 7 })
    await enqueueRecord({ ...BASE, equipment_code: 'Ônix' }, { userId: 9 })

    const resultado = await syncPending({ userId: 7 })

    expect(resultado.sent).toBe(1)
    expect(enviar).toHaveBeenCalledTimes(1)
    expect((await listRecordsForUser(7))[0]?.sync_status).toBe('synced')
    expect(await listPendingForUser(9)).toHaveLength(1)
  })

  it('mantém pendente com motivo quando o envio falha e tenta de novo', async () => {
    enviar.mockRejectedValueOnce(new Error('Servidor fora do ar.'))
    enviar.mockResolvedValueOnce(resposta(11))

    await enqueueRecord(BASE, { userId: 7 })

    const primeira = await syncPending({ userId: 7 })
    expect(primeira.failed).toBe(1)

    const pendente = (await listPendingForUser(7))[0]
    expect(pendente?.sync_status).toBe('error')
    expect(pendente?.last_error).toBe('Servidor fora do ar.')
    expect(pendente?.attempts).toBe(1)

    const segunda = await syncPending({ userId: 7 })
    expect(segunda.sent).toBe(1)
    expect(await listPendingForUser(7)).toHaveLength(0)
  })

  it('não marca erro quando o token expirou: o registro continua pendente', async () => {
    enviar.mockRejectedValue({ status: 401, message: 'Sessão expirada.' })

    await enqueueRecord(BASE, { userId: 7 })

    await syncPending({ userId: 7 })

    const [pendente] = await listPendingForUser(7)
    expect(pendente?.sync_status).toBe('pending')
    expect(pendente?.last_error).toBeNull()
    expect(pendente?.attempts).toBe(0)
  })

  it('envia a resposta de abastecimento da abertura, inclusive false', async () => {
    await enqueueRecord(
      { ...BASE, needs_refueling: false, fuel_liters: null },
      { userId: 7 },
    )
    enviar.mockResolvedValue(resposta(27))

    const resultado = await syncPending({ userId: 7 })

    expect(resultado.sent).toBe(1)
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        needs_refueling: false,
        fuel_liters: null,
      }),
    )
  })

  it('envia as duas respostas quando a criação já está encerrada', async () => {
    const registro = await enqueueRecord(
      { ...BASE, needs_refueling: true, fuel_liters: 5 },
      { userId: 7 },
    )
    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_fuel_liters: null,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })
    enviar.mockResolvedValue(resposta(28))

    const resultado = await syncPending({ userId: 7 })

    expect(resultado.sent).toBe(1)
    expect(fechar).not.toHaveBeenCalled()
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        needs_refueling: true,
        fuel_liters: 5,
        closing_needs_refueling: false,
        closing_fuel_liters: null,
      }),
    )
  })

  it('envia a resposta de abastecimento do encerramento sem alterar a abertura', async () => {
    const registro = await enqueueRecord(
      { ...BASE, needs_refueling: false, fuel_liters: null },
      { userId: 7 },
    )
    enviar.mockResolvedValue(resposta(29))
    await syncPending({ userId: 7 })

    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: true,
      closing_fuel_liters: 8,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })
    fechar.mockResolvedValue({
      ...resposta(29),
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_needs_refueling: true,
      closing_fuel_liters: 8,
    })

    const resultado = await syncPending({ userId: 7 })

    expect(resultado.sent).toBe(1)
    expect(fechar).toHaveBeenCalledWith(
      expect.objectContaining({
        needs_refueling: false,
        fuel_liters: null,
        closing_needs_refueling: true,
        closing_fuel_liters: 8,
      }),
    )
  })

  it('informa o progresso a cada registro', async () => {
    enviar.mockResolvedValue(resposta(12))
    await enqueueRecord(BASE, { userId: 7 })
    await enqueueRecord({ ...BASE, recorded_at: '08:00' }, { userId: 7 })

    const progresso: { sent: number; failed: number; total: number }[] = []
    const resultado = await syncPending({
      userId: 7,
      onProgress: (evento) => progresso.push(evento),
    })

    expect(resultado.sent).toBe(2)
    expect(resultado.remaining).toBe(0)
    expect(progresso).toHaveLength(2)
    expect(progresso.at(-1)).toEqual({ sent: 2, failed: 0, total: 2 })
  })

  it('sem usuário não envia nada', async () => {
    const resultado = await syncPending({})

    expect(resultado).toEqual({ sent: 0, failed: 0, remaining: 0 })
    expect(enviar).not.toHaveBeenCalled()
  })

  it('cria já encerrado quando o registro foi encerrado antes do primeiro sync', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })

    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    enviar.mockResolvedValue({
      ...resposta(20),
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
    })

    const resultado = await syncPending({ userId: 7 })

    expect(resultado.sent).toBe(1)
    expect(enviar).toHaveBeenCalledTimes(1)
    expect(fechar).not.toHaveBeenCalled()

    const salvo = await getRecord(registro.client_uuid)
    expect(salvo?.sync_status).toBe('synced')
    expect(salvo?.close_sync_status).toBe('synced')
    expect(await listPendingForUser(7)).toHaveLength(0)
  })

  it('envia só o encerramento quando o registro já existe no servidor', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })
    enviar.mockResolvedValue(resposta(21))

    await syncPending({ userId: 7 })

    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    fechar.mockResolvedValue({
      ...resposta(21),
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
    })

    const resultado = await syncPending({ userId: 7 })

    expect(resultado.sent).toBe(1)
    expect(fechar).toHaveBeenCalledTimes(1)
    const salvo = await getRecord(registro.client_uuid)
    expect(salvo?.close_sync_status).toBe('synced')
    expect(await listPendingForUser(7)).toHaveLength(0)
  })

  it('anota o aviso de cache antes de enviar', async () => {
    const equipamento: Equipment = {
      id: 1,
      short_code: '38A29FD7',
      code: 'Pérola',
      kind: 'maquina',
      model: 'Escavadeira nova',
      label: null,
      current_hour_meter: 999,
      is_active: true,
    }

    const registro = await enqueueRecord(
      {
        ...BASE,
        equipment_snapshot: {
          code: 'Pérola',
          kind: 'maquina',
          model: 'Escavadeira',
          label: null,
          is_active: true,
        },
        equipment_cache_at: '2026-12-09T07:00:00Z',
      },
      { userId: 7 },
    )

    atualizarEquipamentos.mockResolvedValue([equipamento])
    enviar.mockResolvedValue(resposta(22))

    await syncPending({ userId: 7, online: true })

    const salvo = await getRecord(registro.client_uuid)
    expect(salvo?.cache_warning).toContain('haviam mudado')
  })

  it('segue sem aviso quando a lista não pode ser atualizada', async () => {
    const registro = await enqueueRecord(
      {
        ...BASE,
        equipment_snapshot: {
          code: 'Pérola',
          kind: 'maquina',
          model: 'Escavadeira',
          label: null,
          is_active: true,
        },
        equipment_cache_at: '2026-12-09T07:00:00Z',
      },
      { userId: 7 },
    )

    atualizarEquipamentos.mockRejectedValue(new Error('Sem rede.'))
    enviar.mockResolvedValue(resposta(23))

    const resultado = await syncPending({ userId: 7, online: true })

    expect(resultado.sent).toBe(1)
    const salvo = await getRecord(registro.client_uuid)
    expect(salvo?.cache_warning).toBeUndefined()
  })

  it('interrompe a rodada em conta desativada e preserva os pendentes sem contar tentativa', async () => {
    await enqueueRecord(BASE, { userId: 7 })
    await enqueueRecord({ ...BASE, recorded_at: '08:00' }, { userId: 7 })
    enviar.mockRejectedValue(erroContaInativa())

    const resultado = await syncPending({ userId: 7 })

    expect(resultado).toEqual({
      sent: 0,
      failed: 0,
      remaining: 2,
      accountInactive: true,
    })
    expect(enviar).toHaveBeenCalledTimes(1)

    const pendentes = await listPendingForUser(7)
    expect(pendentes).toHaveLength(2)

    for (const pendente of pendentes) {
      expect(pendente.sync_status).toBe('pending')
      expect(pendente.last_error).toBeNull()
      expect(pendente.attempts).toBe(0)
    }
  })

  it('trata usuário removido (não autenticado) como conta inativa no encerramento', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })
    enviar.mockResolvedValue(resposta(24))

    await syncPending({ userId: 7 })

    await closeQueuedRecord(registro.client_uuid, {
      closed_on: '2026-12-09',
      closed_at: '17:00',
      closing_hour_meter: 150,
      closing_hour_meter_source: 'manual',
      closing_needs_refueling: false,
      closing_hour_meter_photo_blob: new Blob(['fim'], { type: 'image/jpeg' }),
    })

    fechar.mockRejectedValue(erroContaInativa('Não autenticado.'))

    const resultado = await syncPending({ userId: 7 })

    expect(resultado).toMatchObject({
      sent: 0,
      failed: 0,
      remaining: 1,
      accountInactive: true,
    })

    const salvo = await getRecord(registro.client_uuid)
    expect(salvo?.sync_status).toBe('synced')
    expect(salvo?.close_sync_status).toBe('pending')
    expect(salvo?.last_error).toBeNull()
    expect(salvo?.attempts).toBe(0)
  })

  it('interrompe antes de enviar quando atualizar equipamentos detecta conta desativada', async () => {
    await enqueueRecord(BASE, { userId: 7 })
    atualizarEquipamentos.mockRejectedValue(erroContaInativa())
    enviar.mockResolvedValue(resposta(25))

    const resultado = await syncPending({ userId: 7, online: true })

    expect(resultado).toEqual({
      sent: 0,
      failed: 0,
      remaining: 1,
      accountInactive: true,
    })
    expect(enviar).not.toHaveBeenCalled()

    const [pendente] = await listPendingForUser(7)
    expect(pendente?.sync_status).toBe('pending')
    expect(pendente?.attempts).toBe(0)
    expect(pendente?.last_error).toBeNull()
  })

  it.each([
    ['422', new ApiError('Dados inválidos.', 422)],
    [
      '500',
      new ApiError('O servidor não conseguiu concluir a operação. Tente de novo.', 500),
    ],
    ['429', new ApiError('Muitas tentativas. Aguarde um pouco e tente de novo.', 429)],
    ['rede', new ApiError('Sem conexão com o servidor. Verifique a rede.')],
  ])(
    'mantém erro comum em %s sem marcar conta inativa',
    async (_nome, erro) => {
      await enqueueRecord(BASE, { userId: 7 })
      enviar.mockRejectedValue(erro)

      const resultado = await syncPending({ userId: 7 })

      expect(resultado.failed).toBe(1)
      expect(resultado.accountInactive).toBeUndefined()

      const [pendente] = await listPendingForUser(7)
      expect(pendente?.sync_status).toBe('error')
      expect(pendente?.last_error).toBe(erro.message)
      expect(pendente?.attempts).toBe(1)
    },
  )

  it('libera o lock após conta inativa e permite nova rodada com sessão válida', async () => {
    await enqueueRecord(BASE, { userId: 7 })
    enviar.mockRejectedValueOnce(erroContaInativa())
    enviar.mockResolvedValueOnce(resposta(26))

    const primeira = await syncPending({ userId: 7 })
    expect(primeira.accountInactive).toBe(true)
    expect(primeira.remaining).toBe(1)

    const segunda = await syncPending({ userId: 7 })
    expect(segunda).toEqual({ sent: 1, failed: 0, remaining: 0 })
    expect(await listPendingForUser(7)).toHaveLength(0)
  })

  it('preserva a fila pendente ao limpar sessão e credenciais da conta inativa', async () => {
    const registro = await enqueueRecord(BASE, { userId: 7 })
    await saveSession({ token: 'token-antigo', user: USUARIO })

    await clearSession()
    await limparCredenciais()

    expect((await getSession()).token).toBeNull()
    expect((await getSession()).user).toBeNull()

    const pendentes = await listPendingForUser(7)
    expect(pendentes).toHaveLength(1)
    expect(pendentes[0]?.client_uuid).toBe(registro.client_uuid)
    expect(pendentes[0]?.sync_status).toBe('pending')
    expect(pendentes[0]?.attempts).toBe(0)
  })
})
