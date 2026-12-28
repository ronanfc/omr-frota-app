import { apiBaseUrl } from './settings'
import type {
  Equipment,
  OperationRecord,
  QueuedRecord,
  Session,
  User,
} from './types'

export class ApiError extends Error {
  readonly status: number
  readonly data: unknown
  readonly accountInactive: boolean

  constructor(
    message: string,
    status = 0,
    data: unknown = null,
    accountInactive = false,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
    this.accountInactive = accountInactive
  }
}

let tokenAtual: string | null = null
let aoExpirarSessao: ((erro: ApiError) => void | Promise<void>) | null = null

export function setApiToken(token: string | null): void {
  tokenAtual = token ?? null
}

export function setUnauthorizedHandler(
  handler: ((erro: ApiError) => void | Promise<void>) | null,
): void {
  aoExpirarSessao = handler
}

/**
 * A API de frota usa 401 tanto para token inválido/revogado quanto para
 * usuário removido, e 401/403 com "Conta desativada" para usuário inativo.
 * Centraliza a leitura para o restante do app não depender do texto em
 * vários componentes.
 */
export function ehContaInativa(
  status: number,
  mensagem: string | null | undefined,
): boolean {
  if (status !== 401 && status !== 403) {
    return false
  }

  const texto = (mensagem ?? '').toLowerCase()

  return (
    texto.includes('conta desativada') ||
    texto.includes('não autenticado') ||
    texto.includes('nao autenticado')
  )
}

interface CorpoErro {
  message?: string
  errors?: Record<string, string[]>
}

function comoCorpoErro(data: unknown): CorpoErro | null {
  if (!data || typeof data !== 'object') {
    return null
  }

  return data as CorpoErro
}

/** Mensagem em português a partir do corpo de erro do Laravel. */
export function mensagemDeErro(
  status: number,
  data: unknown,
  fallback: string | null = null,
): string {
  const corpo = comoCorpoErro(data)

  if (corpo?.errors) {
    const primeira = Object.values(corpo.errors).flat().filter(Boolean)[0]

    if (primeira) {
      return String(primeira)
    }
  }

  if (corpo?.message && corpo.message.trim() !== '') {
    return corpo.message
  }

  if (fallback) {
    return fallback
  }

  if (status === 401) {
    return 'Sua sessão expirou. Entre novamente.'
  }

  if (status === 403) {
    return 'Sua conta não tem permissão para esta ação.'
  }

  if (status === 404) {
    return 'Endereço não encontrado no servidor.'
  }

  if (status === 419) {
    return 'A sessão expirou. Entre novamente.'
  }

  if (status === 429) {
    return 'Muitas tentativas. Aguarde um pouco e tente de novo.'
  }

  if (status >= 500) {
    return 'O servidor não conseguiu concluir a operação. Tente de novo.'
  }

  return 'Não foi possível concluir a operação.'
}

async function lerCorpo(resposta: Response): Promise<unknown> {
  const tipo = resposta.headers.get('content-type') ?? ''

  if (tipo.includes('application/json')) {
    try {
      return await resposta.json()
    } catch {
      return null
    }
  }

  try {
    const texto = await resposta.text()
    return texto ? { message: texto } : null
  } catch {
    return null
  }
}

interface OpcoesRequisicao {
  method?: string
  body?: BodyInit | null
  headers?: Record<string, string>
  timeoutMs?: number
}

async function requisicao<T>(
  caminho: string,
  { method = 'GET', body = null, headers = {}, timeoutMs = 30000 }: OpcoesRequisicao = {},
): Promise<T> {
  const base = await apiBaseUrl()
  const cabecalhos: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  }

  if (tokenAtual) {
    cabecalhos.Authorization = `Bearer ${tokenAtual}`
  }

  const controlador = new AbortController()
  const prazo = setTimeout(() => controlador.abort(), timeoutMs)

  let resposta: Response

  try {
    resposta = await fetch(`${base}${caminho}`, {
      method,
      headers: cabecalhos,
      body,
      signal: controlador.signal,
    })
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'AbortError') {
      throw new ApiError('O servidor demorou demais para responder.')
    }

    throw new ApiError('Sem conexão com o servidor. Verifique a rede.')
  } finally {
    clearTimeout(prazo)
  }

  const data = await lerCorpo(resposta)

  if (resposta.status === 401 || resposta.status === 403) {
    const mensagem = mensagemDeErro(resposta.status, data)
    const accountInactive = ehContaInativa(resposta.status, mensagem)
    const erro = new ApiError(
      mensagem,
      resposta.status,
      data,
      accountInactive,
    )

    if (
      resposta.status === 401 ||
      (accountInactive && Boolean(tokenAtual))
    ) {
      if (aoExpirarSessao) {
        await aoExpirarSessao(erro)
      }
    }

    throw erro
  }

  if (!resposta.ok) {
    throw new ApiError(mensagemDeErro(resposta.status, data), resposta.status, data)
  }

  return data as T
}

/** Login troca e-mail e senha por um token do aparelho. */
export async function login(
  email: string,
  password: string,
  deviceName: string,
): Promise<Session> {
  return requisicao<Session>('/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, device_name: deviceName }),
  })
}

export async function logout(): Promise<void> {
  await requisicao<{ message: string }>('/logout', { method: 'POST' })
}

export async function me(): Promise<User> {
  return requisicao<User>('/me')
}

/** Confere a senha da sessão atual sem criar outro token. */
export async function verifyPassword(password: string): Promise<void> {
  await requisicao<{ message: string }>('/me/verify-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  })
}

export async function updateProfileName(name: string): Promise<User> {
  return requisicao<User>('/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

export async function uploadAvatar(
  blob: Blob,
): Promise<{ avatar_url: string | null }> {
  const dados = new FormData()
  dados.append('photo', blob, nomeDoArquivo(blob))

  return requisicao<{ avatar_url: string | null }>('/me/avatar', {
    method: 'POST',
    body: dados,
  })
}

export async function deleteAvatar(): Promise<{ avatar_url: string | null }> {
  return requisicao<{ avatar_url: string | null }>('/me/avatar', {
    method: 'DELETE',
  })
}

export async function listEquipments(): Promise<Equipment[]> {
  const data = await requisicao<{ data?: Equipment[] }>('/equipments')
  return Array.isArray(data.data) ? data.data : []
}

export interface MyRecordsPage {
  items: OperationRecord[]
  page: number
  lastPage: number
  total: number
}

interface RespostaRegistros {
  data?: OperationRecord[]
  meta?: {
    current_page?: number
    last_page?: number
    total?: number
  }
}

/** Página de registros da própria conta, com a paginação do Laravel. */
export async function listMyRecordsPage({
  page = 1,
  perPage = 20,
}: { page?: number; perPage?: number } = {}): Promise<MyRecordsPage> {
  const data = await requisicao<RespostaRegistros>(
    `/records?mine=1&per_page=${perPage}&page=${page}`,
  )
  const items = Array.isArray(data.data) ? data.data : []
  const meta = data.meta
  const pagina = Math.max(1, page)
  const ultimaPagina =
    typeof meta?.last_page === 'number' && meta.last_page > 0
      ? meta.last_page
      : items.length < perPage
        ? pagina
        : pagina + 1
  const total = typeof meta?.total === 'number' ? meta.total : items.length

  return { items, page: meta?.current_page ?? pagina, lastPage: ultimaPagina, total }
}

/** Últimos registros da própria conta, usados no dashboard. */
export async function listMyRecords(perPage = 5): Promise<OperationRecord[]> {
  const pagina = await listMyRecordsPage({ page: 1, perPage })
  return pagina.items
}

export interface HourMeterOcr {
  hour_meter: number
  raw_text?: string
  confidence?: number
}

/**
 * Lê o visor pelo OCR free do servidor. 422, 404 e falha de rede viram
 * `null` para o formulário liberar a digitação; um 401 continua sendo
 * propagado para o app voltar ao login.
 */
export async function ocrHourMeter(blob: Blob): Promise<HourMeterOcr | null> {
  const dados = new FormData()
  dados.append('photo', blob, nomeDoArquivo(blob))

  try {
    return await requisicao<HourMeterOcr>('/ocr/hour-meter', {
      method: 'POST',
      body: dados,
    })
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      throw erro
    }

    return null
  }
}

function adicionarCampos(
  dados: FormData,
  registro: QueuedRecord,
  campos: (keyof QueuedRecord)[],
): void {
  for (const campo of campos) {
    const valor = registro[campo]

    if (valor !== null && valor !== undefined && valor !== '') {
      dados.append(campo, String(valor))
    }
  }
}

function adicionarSimNao(
  dados: FormData,
  campo: string,
  valor: boolean | null | undefined,
): void {
  // A regra `boolean` do Laravel aceita 1/0 com segurança; "false" como texto
  // não é equivalente e não pode ser omitido quando a resposta é Não.
  dados.append(campo, valor === true ? '1' : '0')
}

/**
 * O Laravel devolve o registro dentro de `data`. Quando o mesmo lançamento
 * já existe excluído no painel, o reenvio recebe esse registro sem que ele
 * apareça na listagem; sem ler o `id` daqui, o aparelho fica sem `server_id`
 * e o reconcile devolve o registro para a fila.
 */
function extrairRegistro(
  resposta: OperationRecord | { data?: OperationRecord },
): OperationRecord {
  if (resposta && typeof resposta === 'object' && 'data' in resposta) {
    const aninhado = (resposta as { data?: OperationRecord }).data

    if (aninhado) {
      return aninhado
    }
  }

  return resposta as OperationRecord
}

/**
 * Envia a abertura ou um registro já encerrado (quando o operador criou e
 * encerrou offline antes do primeiro sync). As fotos têm papéis distintos:
 * `photo` é o visor de abertura, `equipment_photo` é o equipamento e
 * `closing_hour_meter_photo` é o visor de encerramento.
 */
export async function createRecord(
  registro: QueuedRecord,
): Promise<OperationRecord> {
  const dados = new FormData()

  dados.append('lifecycle', registro.closed_on ? 'closed' : 'open')

  adicionarCampos(dados, registro, [
    'client_uuid',
    'equipment_id',
    'recorded_on',
    'recorded_at',
    'operator_name',
    'hour_meter',
    'hour_meter_source',
    'status',
    'stop_started_on',
    'stop_started_at',
    'stop_reason',
    'return_forecast_at',
    'location',
    'fuel_liters',
    'notes',
    'cache_warning',
  ])

  adicionarSimNao(dados, 'needs_refueling', registro.needs_refueling)

  if (registro.closed_on) {
    adicionarCampos(dados, registro, [
      'closed_on',
      'closed_at',
      'closing_hour_meter',
      'closing_hour_meter_source',
      'closing_fuel_liters',
      'close_client_uuid',
    ])
    adicionarSimNao(
      dados,
      'closing_needs_refueling',
      registro.closing_needs_refueling === true,
    )
  }

  if (registro.photo_blob) {
    dados.append(
      'equipment_photo',
      registro.photo_blob,
      nomeDoArquivo(registro.photo_blob),
    )
  }

  if (registro.hour_meter_photo_blob) {
    dados.append(
      'photo',
      registro.hour_meter_photo_blob,
      nomeDoArquivo(registro.hour_meter_photo_blob),
    )
  }

  if (registro.closing_hour_meter_photo_blob) {
    dados.append(
      'closing_hour_meter_photo',
      registro.closing_hour_meter_photo_blob,
      nomeDoArquivo(registro.closing_hour_meter_photo_blob),
    )
  }

  const resposta = await requisicao<
    OperationRecord | { data?: OperationRecord }
  >('/records', { method: 'POST', body: dados })

  return extrairRegistro(resposta)
}

/** Encerra um registro que já existe no servidor. */
export async function closeRecord(
  registro: QueuedRecord,
): Promise<OperationRecord> {
  if (!registro.server_id) {
    throw new ApiError('Registro ainda não sincronizado.')
  }

  const dados = new FormData()

  adicionarCampos(dados, registro, [
    'close_client_uuid',
    'closed_on',
    'closed_at',
    'closing_hour_meter',
    'closing_hour_meter_source',
    'closing_fuel_liters',
  ])
  adicionarSimNao(
    dados,
    'closing_needs_refueling',
    registro.closing_needs_refueling === true,
  )

  if (registro.closing_hour_meter_photo_blob) {
    dados.append(
      'closing_hour_meter_photo',
      registro.closing_hour_meter_photo_blob,
      nomeDoArquivo(registro.closing_hour_meter_photo_blob),
    )
  }

  const resposta = await requisicao<
    OperationRecord | { data?: OperationRecord }
  >(`/records/${registro.server_id}/close`, { method: 'POST', body: dados })

  return extrairRegistro(resposta)
}

function nomeDoArquivo(blob: Blob): string {
  const tipo = blob.type ?? ''

  if (tipo.includes('png')) {
    return 'foto.png'
  }

  if (tipo.includes('webp')) {
    return 'foto.webp'
  }

  return 'foto.jpg'
}
