import type { OperationRecord } from './types'

const CABECALHO = [
  'Equipamento',
  'Data',
  'Hora',
  'Operador',
  'Horímetro',
  'Origem do horímetro',
  'Necessita de abastecimento (abertura)',
  'Abastecimento (abertura) (L)',
  'Estado',
  'Encerrado em',
  'Horímetro de encerramento',
  'Origem do encerramento',
  'Necessita de abastecimento (encerramento)',
  'Abastecimento (encerramento) (L)',
  'Situação',
  'Início da parada',
  'Motivo da parada',
  'Previsão de retorno',
  'Local/obra',
  'Observações',
  'Aviso de cache',
  'Sincronização',
]

function dataBr(valor?: string | null): string {
  if (!valor) {
    return ''
  }

  const [ano, mes, dia] = String(valor).slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : String(valor)
}

function numeroBr(valor?: number | null): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) {
    return ''
  }

  return String(valor).replace('.', ',')
}

function rotuloSincronizacao(status?: string): string {
  if (status === 'synced') {
    return 'Sincronizado'
  }

  if (status === 'error') {
    return 'Erro no envio'
  }

  return 'Pendente'
}

function rotuloOrigem(origem?: string | null): string {
  if (origem === 'ocr') {
    return 'OCR'
  }

  if (origem === 'manual') {
    return 'Manual'
  }

  return ''
}

function rotuloResposta(valor?: boolean | null): string {
  if (valor === true) {
    return 'Sim'
  }

  if (valor === false) {
    return 'Não'
  }

  return ''
}

function encerradoEm(registro: OperationRecord): string {
  const data = dataBr(registro.closed_on)

  return [data, registro.closed_at].filter(Boolean).join(' ')
}

function celula(valor: unknown): string {
  let texto = valor === null || valor === undefined ? '' : String(valor)

  // Evita que o Excel interprete o conteúdo como fórmula.
  if (/^[=+\-@]/.test(texto)) {
    texto = `'${texto}`
  }

  if (/[";\n\r]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`
  }

  return texto
}

/** Gera o CSV com BOM, separador `;` e escape de aspas. */
export function recordsToCsv(
  registros: OperationRecord[],
  { userId = null }: { userId?: number | null } = {},
): string {
  const lista =
    userId === null
      ? registros
      : registros.filter((registro) => String(registro.user_id) === String(userId))

  const linhas = [CABECALHO.map(celula).join(';')]

  for (const registro of lista) {
    const inicioParada = registro.stop_started_on
      ? `${dataBr(registro.stop_started_on)} ${registro.stop_started_at ?? ''}`.trim()
      : ''

    linhas.push(
      [
        registro.equipment?.code ?? registro.equipment_code ?? '',
        dataBr(registro.recorded_on),
        registro.recorded_at ?? '',
        registro.operator_name ?? '',
        numeroBr(registro.hour_meter),
        rotuloOrigem(registro.hour_meter_source),
        rotuloResposta(registro.needs_refueling),
        numeroBr(registro.fuel_liters),
        registro.closed_on ? 'Encerrado' : 'Aberto',
        encerradoEm(registro),
        numeroBr(registro.closing_hour_meter),
        rotuloOrigem(registro.closing_hour_meter_source),
        rotuloResposta(registro.closing_needs_refueling),
        numeroBr(registro.closing_fuel_liters),
        registro.status_label ?? registro.status ?? '',
        inicioParada,
        registro.stop_reason_label ?? '',
        registro.return_forecast_at ? dataBr(registro.return_forecast_at) : '',
        registro.location ?? '',
        registro.notes ?? '',
        registro.cache_warning ?? '',
        rotuloSincronizacao(registro.sync_status),
      ]
        .map(celula)
        .join(';'),
    )
  }

  return `\uFEFF${linhas.join('\r\n')}\r\n`
}

/** Baixa o CSV no navegador. */
export function downloadCsv(
  registros: OperationRecord[],
  nome = 'frota.csv',
  { userId = null }: { userId?: number | null } = {},
): void {
  const csv = recordsToCsv(registros, { userId })
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = nome
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
