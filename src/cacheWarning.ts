import { formatarHorimetro } from './hourMeter'
import type {
  Equipment,
  EquipmentSnapshot,
  QueuedRecord,
} from './types'

/** Snapshot da identidade do equipamento, sem o horímetro. */
export function snapshotEquipment(equipamento: Equipment): EquipmentSnapshot {
  return {
    code: equipamento.code,
    kind: equipamento.kind,
    model: equipamento.model ?? null,
    label: equipamento.label ?? null,
    is_active: equipamento.is_active,
  }
}

function dataBr(iso: string | null | undefined): string {
  if (!iso) {
    return ''
  }

  const data = new Date(iso)

  if (Number.isNaN(data.getTime())) {
    return ''
  }

  return data.toLocaleDateString('pt-BR')
}

function mesmoSnapshot(
  snapshot: EquipmentSnapshot,
  atual: Equipment,
): boolean {
  return (
    snapshot.code === atual.code &&
    snapshot.kind === atual.kind &&
    (snapshot.model ?? null) === (atual.model ?? null) &&
    (snapshot.label ?? null) === (atual.label ?? null) &&
    Boolean(snapshot.is_active) === Boolean(atual.is_active)
  )
}

/**
 * Nota para leitura de abertura menor que a última leitura conhecida do
 * equipamento. Usada tanto na criação local quanto no aviso do sync.
 */
export function avisoHorimetroMenor(
  hourMeter: number,
  referencia: number,
): string {
  return `A leitura de abertura (${formatarHorimetro(hourMeter)} h) é menor que a última leitura registrada para o equipamento (${formatarHorimetro(referencia)} h).`
}

/**
 * Compara o snapshot guardado no registro com a lista atual e, quando o
 * registro ainda não existe no servidor, valida a leitura de abertura
 * contra a maior leitura atual do equipamento. O aviso resultante combina
 * as duas verificações.
 */
export function buildCacheWarning(
  registro: QueuedRecord,
  equipamentosAtuais: Equipment[],
): string | null {
  const snapshot = registro.equipment_snapshot
  const atual = equipamentosAtuais.find(
    (equipamento) => String(equipamento.id) === String(registro.equipment_id),
  )
  const notas: string[] = []

  if (snapshot) {
    const data = dataBr(registro.equipment_cache_at)
    const referencia = data ? ` de ${data}` : ''

    if (!atual) {
      notas.push(
        `Registro criado com a lista de equipamentos${referencia}. No envio, o equipamento ${snapshot.code} não estava mais na lista ativa.`,
      )
    } else if (!mesmoSnapshot(snapshot, atual)) {
      notas.push(
        `Registro criado com a lista de equipamentos${referencia}. No envio, os dados do equipamento ${snapshot.code} haviam mudado.`,
      )
    }
  }

  // Um registro que já existe no servidor está apenas encerrando; a
  // abertura dele já foi validada na criação.
  if (
    !registro.server_id &&
    atual &&
    registro.hour_meter < atual.current_hour_meter
  ) {
    notas.push(
      avisoHorimetroMenor(registro.hour_meter, atual.current_hour_meter),
    )
  }

  return notas.length > 0 ? notas.join(' ') : null
}
