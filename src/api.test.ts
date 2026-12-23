import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  closeRecord,
  createRecord,
  ocrHourMeter,
  setApiToken,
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
})
