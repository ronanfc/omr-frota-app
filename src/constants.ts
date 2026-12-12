import type { OperationStatus, StopReason } from './types'

export interface Opcao<T extends string> {
  valor: T
  rotulo: string
}

export const SITUACOES: Opcao<OperationStatus>[] = [
  { valor: 'em_operacao', rotulo: 'Em operação' },
  { valor: 'disponivel', rotulo: 'Disponível' },
  { valor: 'parada_defeito', rotulo: 'Parada por defeito' },
  { valor: 'em_manutencao', rotulo: 'Em manutenção' },
  { valor: 'aguardando_pecas', rotulo: 'Aguardando peças' },
  { valor: 'aguardando_oficina', rotulo: 'Aguardando oficina' },
  { valor: 'parada_falta_servico', rotulo: 'Parada por falta de serviço' },
]

export const MOTIVOS_PARADA: Opcao<StopReason>[] = [
  { valor: 'falha_mecanica', rotulo: 'Falha mecânica' },
  { valor: 'falha_hidraulica', rotulo: 'Falha hidráulica' },
  { valor: 'falha_eletrica', rotulo: 'Falha elétrica' },
  { valor: 'motor', rotulo: 'Motor' },
  { valor: 'esteira_pneus_material_rodante', rotulo: 'Esteira / pneus / material rodante' },
  { valor: 'manutencao_preventiva', rotulo: 'Manutenção preventiva' },
  { valor: 'aguardando_pecas', rotulo: 'Aguardando peças' },
  { valor: 'acidente_dano', rotulo: 'Acidente / dano' },
  { valor: 'falta_operador', rotulo: 'Falta de operador' },
  { valor: 'falta_servico', rotulo: 'Falta de serviço' },
  { valor: 'outro', rotulo: 'Outro' },
]

const COM_PARADA = new Set<OperationStatus>([
  'parada_defeito',
  'em_manutencao',
  'aguardando_pecas',
  'aguardando_oficina',
])

export function exigeDadosDeParada(status: OperationStatus): boolean {
  return COM_PARADA.has(status)
}

export function rotuloSituacao(status: string): string {
  return SITUACOES.find((item) => item.valor === status)?.rotulo ?? status
}

export function rotuloMotivo(motivo: string): string {
  return MOTIVOS_PARADA.find((item) => item.valor === motivo)?.rotulo ?? motivo
}

/** Origem do horímetro como o operador vê: leitura automática ou digitada. */
export function rotuloOrigem(valor?: string | null): string {
  return valor === 'ocr' ? 'Lido' : 'Digitado'
}

function doisDigitos(valor: number): string {
  return String(valor).padStart(2, '0')
}

export function dataDeHoje(agora: Date = new Date()): string {
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`
}

export function horaAgora(agora: Date = new Date()): string {
  return `${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}`
}

export function dataBr(valor?: string | null): string {
  if (!valor) {
    return ''
  }

  const [ano, mes, dia] = String(valor).slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : String(valor)
}

export function dataHoraBr(registro: {
  recorded_on?: string
  recorded_at?: string
}): string {
  const data = dataBr(registro.recorded_on)
  return [data, registro.recorded_at].filter(Boolean).join(' ')
}
