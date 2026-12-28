import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  closeRecord,
  createRecord,
  ehContaInativa,
  listMyRecords,
  listMyRecordsPage,
  ocrHourMeter,
  setApiToken,
  setUnauthorizedHandler,
  verifyPassword,
} from './api'
import type { QueuedRecord } from './types'

const fetchMock = vi.fn()

function resposta(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function blob(): Blob {
  return new Blob(['imagem'], { type: 'image/jpeg' })
}

function registro(sobrescritas: Partial<QueuedRecord> = {}): QueuedRecord {
  return {
    client_uuid: 'uuid-1',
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

beforeEach(() => {
  setApiToken(null)
  setUnauthorizedHandler(null)
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('API da frota', () => {
  it('usa a URL absoluta configurada no build e mantém o token Bearer', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://omrconstrutora.localhost/api/v1/')
    setApiToken('token-de-teste')
    fetchMock.mockResolvedValue(resposta(200, { message: 'Senha confirmada.' }))

    await verifyPassword('segredo')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const headers = init.headers as Record<string, string>

    expect(url).toBe(
      'https://omrconstrutora.localhost/api/v1/me/verify-password',
    )
    expect(headers.Authorization).toBe('Bearer token-de-teste')
  })

  it('lê o visor no endpoint de OCR', async () => {
    fetchMock.mockResolvedValue(
      resposta(200, { hour_meter: 481, raw_text: '00481', confidence: 90 }),
    )

    const resultado = await ocrHourMeter(blob())

    expect(resultado?.hour_meter).toBe(481)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/ocr/hour-meter')
  })

  it('devolve nulo quando o OCR não consegue ler', async () => {
    fetchMock.mockResolvedValue(resposta(422, { message: 'Não foi possível.' }))

    await expect(ocrHourMeter(blob())).resolves.toBeNull()
  })

  it('propaga 401 do OCR', async () => {
    fetchMock.mockResolvedValue(resposta(401, { message: 'Sessão expirada.' }))

    await expect(ocrHourMeter(blob())).rejects.toBeInstanceOf(ApiError)
  })

  it('verifica a senha da sessão sem pedir outro token', async () => {
    fetchMock.mockResolvedValue(resposta(200, { message: 'Senha confirmada.' }))

    await verifyPassword('segredo')

    const [url, init] = fetchMock.mock.calls[0]!

    expect(url).toBe('/api/v1/me/verify-password')
    expect(init?.method).toBe('POST')
    expect(init?.body).toBe(JSON.stringify({ password: 'segredo' }))
  })

  it('propaga 422 quando a senha guardada não confere', async () => {
    fetchMock.mockResolvedValue(
      resposta(422, { message: 'Senha atual incorreta.' }),
    )

    await expect(verifyPassword('errada')).rejects.toBeInstanceOf(ApiError)
  })

  it('envia a abertura com lifecycle open e as duas fotos', async () => {
    fetchMock.mockResolvedValue(resposta(201, { id: 10 }))

    await createRecord(
      registro({
        photo_blob: blob(),
        hour_meter_photo_blob: blob(),
        hour_meter_source: 'ocr',
      }),
    )

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(url).toBe('/api/v1/records')
    expect(corpo.get('lifecycle')).toBe('open')
    expect(corpo.get('photo')).toBeTruthy()
    expect(corpo.get('equipment_photo')).toBeTruthy()
    expect(corpo.get('hour_meter_source')).toBe('ocr')
    expect(corpo.has('closing_hour_meter_photo')).toBe(false)
  })

  it('envia o registro já encerrado com o bloco final', async () => {
    fetchMock.mockResolvedValue(resposta(201, { id: 11 }))

    await createRecord(
      registro({
        closed_on: '2026-12-09',
        closed_at: '17:00',
        closing_hour_meter: 150,
        closing_hour_meter_source: 'manual',
        close_client_uuid: 'close-1',
        closing_hour_meter_photo_blob: blob(),
      }),
    )

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(corpo.get('lifecycle')).toBe('closed')
    expect(corpo.get('closed_on')).toBe('2026-12-09')
    expect(corpo.get('closing_hour_meter')).toBe('150')
    expect(corpo.get('close_client_uuid')).toBe('close-1')
    expect(corpo.get('closing_hour_meter_photo')).toBeTruthy()
  })

  it('desembrulha o registro devolvido em data na criação e no encerramento', async () => {
    fetchMock.mockResolvedValueOnce(
      resposta(201, {
        data: { id: 21, client_uuid: 'uuid-1', user_id: 7 },
      }),
    )

    const criado = await createRecord(registro())

    expect(criado.id).toBe(21)
    expect(criado.client_uuid).toBe('uuid-1')

    fetchMock.mockResolvedValueOnce(
      resposta(200, {
        data: { id: 22, client_uuid: 'uuid-2', user_id: 7 },
      }),
    )

    const encerrado = await closeRecord(
      registro({ server_id: 22, close_client_uuid: 'close-1' }),
    )

    expect(encerrado.id).toBe(22)
    expect(encerrado.client_uuid).toBe('uuid-2')
  })

  it('envia o encerramento para o registro existente', async () => {
    fetchMock.mockResolvedValue(resposta(200, { id: 12 }))

    await closeRecord(
      registro({
        server_id: 12,
        closed_on: '2026-12-09',
        closed_at: '17:00',
        closing_hour_meter: 150,
        closing_hour_meter_source: 'manual',
        close_client_uuid: 'close-2',
        closing_hour_meter_photo_blob: blob(),
      }),
    )

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(url).toBe('/api/v1/records/12/close')
    expect(corpo.get('close_client_uuid')).toBe('close-2')
    expect(corpo.get('closing_hour_meter')).toBe('150')
    expect(corpo.get('closing_hour_meter_photo')).toBeTruthy()
  })

  it('recusa encerrar registro sem id do servidor', async () => {
    await expect(closeRecord(registro())).rejects.toThrow(/sincronizado/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envia a resposta de abertura Sim e os litros opcionais', async () => {
    fetchMock.mockResolvedValue(resposta(201, { id: 13 }))

    await createRecord(
      registro({ needs_refueling: true, fuel_liters: 12.5 }),
    )

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(corpo.get('needs_refueling')).toBe('1')
    expect(corpo.get('fuel_liters')).toBe('12.5')
    expect(corpo.has('closing_needs_refueling')).toBe(false)
  })

  it('envia a resposta de abertura Não sem omitir o booleano nem inventar litros', async () => {
    fetchMock.mockResolvedValue(resposta(201, { id: 14 }))

    await createRecord(
      registro({ needs_refueling: false, fuel_liters: null }),
    )

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(corpo.get('needs_refueling')).toBe('0')
    expect(corpo.has('fuel_liters')).toBe(false)
  })

  it('envia as duas respostas de abastecimento na criação já encerrada', async () => {
    fetchMock.mockResolvedValue(resposta(201, { id: 15 }))

    await createRecord(
      registro({
        needs_refueling: false,
        fuel_liters: null,
        closed_on: '2026-12-09',
        closed_at: '17:00',
        closing_hour_meter: 150,
        closing_hour_meter_source: 'manual',
        closing_needs_refueling: true,
        closing_fuel_liters: 8,
        close_client_uuid: 'close-3',
      }),
    )

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(corpo.get('lifecycle')).toBe('closed')
    expect(corpo.get('needs_refueling')).toBe('0')
    expect(corpo.has('fuel_liters')).toBe(false)
    expect(corpo.get('closing_needs_refueling')).toBe('1')
    expect(corpo.get('closing_fuel_liters')).toBe('8')
  })

  it('envia a resposta Não do encerramento no endpoint de close', async () => {
    fetchMock.mockResolvedValue(resposta(200, { id: 16 }))

    await closeRecord(
      registro({
        server_id: 16,
        closed_on: '2026-12-09',
        closed_at: '17:00',
        closing_hour_meter: 150,
        closing_hour_meter_source: 'manual',
        closing_needs_refueling: false,
        closing_fuel_liters: null,
        close_client_uuid: 'close-4',
      }),
    )

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const corpo = init.body as FormData

    expect(url).toBe('/api/v1/records/16/close')
    expect(corpo.get('closing_needs_refueling')).toBe('0')
    expect(corpo.has('closing_fuel_liters')).toBe(false)
    expect(corpo.has('needs_refueling')).toBe(false)
  })
})

describe('listagem paginada dos registros da conta', () => {
  it('consulta a página pedida e lê os metadados do Laravel', async () => {
    fetchMock.mockResolvedValue(
      resposta(200, {
        data: [{ id: 1, client_uuid: 'uuid-1' }],
        meta: { current_page: 2, last_page: 4, per_page: 20, total: 71 },
      }),
    )

    const pagina = await listMyRecordsPage({ page: 2, perPage: 20 })

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/v1/records?mine=1&per_page=20&page=2',
    )
    expect(pagina.items).toHaveLength(1)
    expect(pagina.page).toBe(2)
    expect(pagina.lastPage).toBe(4)
    expect(pagina.total).toBe(71)
  })

  it('trata a página sem metadados pelo tamanho da lista', async () => {
    const cheia = Array.from({ length: 20 }, (_, indice) => ({
      id: indice + 1,
      client_uuid: `uuid-${indice}`,
    }))
    fetchMock.mockResolvedValueOnce(
      resposta(200, {
        data: cheia,
        meta: { current_page: 1, last_page: 3, total: 60 },
      }),
    )

    await expect(listMyRecordsPage({ page: 1, perPage: 20 })).resolves.toEqual({
      items: cheia,
      page: 1,
      lastPage: 3,
      total: 60,
    })

    fetchMock.mockResolvedValueOnce(resposta(200, { data: cheia }))
    const semMeta = await listMyRecordsPage({ page: 1, perPage: 20 })
    expect(semMeta.lastPage).toBe(2)

    fetchMock.mockResolvedValueOnce(resposta(200, { data: cheia.slice(0, 5) }))
    const ultima = await listMyRecordsPage({ page: 2, perPage: 20 })
    expect(ultima.lastPage).toBe(2)
    expect(ultima.total).toBe(5)
  })

  it('mantém o dashboard buscando cinco registros na primeira página', async () => {
    fetchMock.mockResolvedValue(
      resposta(200, {
        data: [{ id: 1, client_uuid: 'uuid-1' }],
        meta: { current_page: 1, last_page: 1, per_page: 5, total: 1 },
      }),
    )

    const registros = await listMyRecords()

    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      '/api/v1/records?mine=1&per_page=5&page=1',
    )
    expect(registros).toHaveLength(1)
  })
})

describe('conta inativa', () => {
  it('classifica conta desativada e não autenticado em 401 e 403', () => {
    expect(
      ehContaInativa(401, 'Conta desativada. Procure o administrador.'),
    ).toBe(true)
    expect(
      ehContaInativa(403, 'Conta desativada. Procure o administrador.'),
    ).toBe(true)
    expect(ehContaInativa(401, 'Não autenticado.')).toBe(true)
    expect(ehContaInativa(403, 'Não autenticado.')).toBe(true)

    expect(ehContaInativa(401, 'Sua sessão expirou. Entre novamente.')).toBe(
      false,
    )
    expect(
      ehContaInativa(422, 'Conta desativada. Procure o administrador.'),
    ).toBe(false)
    expect(ehContaInativa(500, 'Não autenticado.')).toBe(false)
    expect(ehContaInativa(0, 'Sem conexão com o servidor.')).toBe(false)
    expect(ehContaInativa(401, null)).toBe(false)
  })

  it('marca conta desativada no envio de registro e entrega o erro ao handler', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setApiToken('token-antigo')
    fetchMock.mockResolvedValue(
      resposta(401, {
        message: 'Conta desativada. Procure o administrador.',
      }),
    )

    const erro = await createRecord(registro()).catch((falha) => falha)

    expect(erro).toBeInstanceOf(ApiError)
    expect(erro.status).toBe(401)
    expect(erro.accountInactive).toBe(true)
    expect(erro.message).toBe('Conta desativada. Procure o administrador.')
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(erro)
  })

  it('marca usuário removido (não autenticado) no envio de registro', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setApiToken('token-antigo')
    fetchMock.mockResolvedValue(resposta(401, { message: 'Não autenticado.' }))

    const erro = await createRecord(registro()).catch((falha) => falha)

    expect(erro).toBeInstanceOf(ApiError)
    expect(erro.status).toBe(401)
    expect(erro.accountInactive).toBe(true)
    expect(erro.message).toBe('Não autenticado.')
    expect(handler).toHaveBeenCalledWith(erro)
  })

  it('marca 403 de conta desativada no encerramento e avisa o handler', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setApiToken('token-antigo')
    fetchMock.mockResolvedValue(
      resposta(403, {
        message: 'Conta desativada. Procure o administrador.',
      }),
    )

    const erro = await closeRecord(
      registro({ server_id: 12, close_client_uuid: 'close-1' }),
    ).catch((falha) => falha)

    expect(erro).toBeInstanceOf(ApiError)
    expect(erro.status).toBe(403)
    expect(erro.accountInactive).toBe(true)
    expect(handler).toHaveBeenCalledWith(erro)
  })

  it('não confunde 401 genérico com conta inativa, mas ainda avisa o handler', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setApiToken('token-antigo')
    fetchMock.mockResolvedValue(
      resposta(401, { message: 'Sua sessão expirou. Entre novamente.' }),
    )

    const erro = await createRecord(registro()).catch((falha) => falha)

    expect(erro).toBeInstanceOf(ApiError)
    expect(erro.accountInactive).toBe(false)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(erro)
  })

  it('não abre conta inativa para 422, 429, 5xx e falha de rede', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setApiToken('token-antigo')

    fetchMock.mockResolvedValue(
      resposta(422, { message: 'Dados inválidos.', errors: { equipment_id: ['Obrigatório.'] } }),
    )
    const erro422 = await createRecord(registro()).catch((falha) => falha)
    expect(erro422).toBeInstanceOf(ApiError)
    expect(erro422.status).toBe(422)
    expect(erro422.accountInactive).toBe(false)

    fetchMock.mockResolvedValue(
      resposta(429, { message: 'Muitas tentativas. Aguarde um pouco.' }),
    )
    const erro429 = await createRecord(registro()).catch((falha) => falha)
    expect(erro429.status).toBe(429)
    expect(erro429.accountInactive).toBe(false)

    fetchMock.mockResolvedValue(
      resposta(500, { message: 'Erro interno do servidor.' }),
    )
    const erro500 = await createRecord(registro()).catch((falha) => falha)
    expect(erro500.status).toBe(500)
    expect(erro500.accountInactive).toBe(false)

    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const erroRede = await createRecord(registro()).catch((falha) => falha)
    expect(erroRede).toBeInstanceOf(ApiError)
    expect(erroRede.status).toBe(0)
    expect(erroRede.accountInactive).toBe(false)

    expect(handler).not.toHaveBeenCalled()
  })
})
