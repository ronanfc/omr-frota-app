export type UserRole = 'admin' | 'editor' | 'operador'

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
  is_active: boolean
  avatar_url: string | null
}

export interface Session {
  token: string | null
  user: User
}

export type EquipmentKind = 'maquina' | 'caminhao'

export interface Equipment {
  id: number
  short_code: string
  code: string
  kind: EquipmentKind
  kind_label?: string
  model: string | null
  label?: string | null
  current_hour_meter: number
  is_active: boolean
  sort_order?: number
}

export interface EquipmentSnapshot {
  code: string
  kind: EquipmentKind
  model: string | null
  label: string | null
  is_active: boolean
}

export type OperationStatus =
  | 'em_operacao'
  | 'disponivel'
  | 'parada_defeito'
  | 'em_manutencao'
  | 'aguardando_pecas'
  | 'aguardando_oficina'
  | 'parada_falta_servico'

export type StopReason =
  | 'falha_mecanica'
  | 'falha_hidraulica'
  | 'falha_eletrica'
  | 'motor'
  | 'esteira_pneus_material_rodante'
  | 'manutencao_preventiva'
  | 'aguardando_pecas'
  | 'acidente_dano'
  | 'falta_operador'
  | 'falta_servico'
  | 'outro'

export type SyncStatus = 'pending' | 'synced' | 'error'
export type CloseSyncStatus = 'none' | 'pending' | 'synced' | 'error'
export type PhotoSource = 'ocr' | 'manual'

export interface RecordEquipment {
  id: number
  code: string
  kind: string
  model: string | null
}

export interface OperationRecord {
  id?: number
  client_uuid: string
  user_id: number
  equipment_id: number
  equipment?: RecordEquipment
  equipment_code?: string
  recorded_on: string
  recorded_at: string
  operator_name: string
  hour_meter: number
  status: OperationStatus
  status_label?: string
  stop_started_on?: string | null
  stop_started_at?: string | null
  stop_reason?: StopReason | null
  stop_reason_label?: string | null
  return_forecast_at?: string | null
  location?: string | null
  needs_refueling?: boolean
  fuel_liters?: number | null
  notes?: string | null
  photo_url?: string | null
  equipment_photo_url?: string | null
  hour_meter_source?: PhotoSource | null
  closed_on?: string | null
  closed_at?: string | null
  closing_hour_meter?: number | null
  closing_hour_meter_photo_url?: string | null
  closing_hour_meter_source?: PhotoSource | null
  closing_needs_refueling?: boolean | null
  closing_fuel_liters?: number | null
  cache_warning?: string | null
  is_closed?: boolean
  created_at?: string
  sync_status?: SyncStatus
  last_error?: string | null
}

export interface QueuedRecord extends OperationRecord {
  sync_status: SyncStatus
  attempts: number
  last_error: string | null
  created_at: string
  synced_at?: string
  server_id?: number | null
  photo_blob?: Blob | null
  hour_meter_photo_blob?: Blob | null
  closing_hour_meter_photo_blob?: Blob | null
  close_client_uuid?: string | null
  close_sync_status: CloseSyncStatus
  close_last_error?: string | null
  closed_synced_at?: string
  equipment_snapshot?: EquipmentSnapshot | null
  equipment_cache_at?: string | null
}

/**
 * Dados exibidos no modal de detalhes. Aceita tanto um registro vindo do
 * servidor (`OperationRecord`) quanto um registro local (`QueuedRecord`),
 * que traz os blobs das fotos e o estado de sincronização.
 */
export interface RecordDetailData extends OperationRecord {
  equipment_snapshot?: EquipmentSnapshot | null
  photo_blob?: Blob | null
  hour_meter_photo_blob?: Blob | null
  closing_hour_meter_photo_blob?: Blob | null
  close_sync_status?: CloseSyncStatus
  close_last_error?: string | null
}

export interface RecordInput {
  equipment_id: number
  equipment_code: string
  recorded_on: string
  recorded_at: string
  operator_name: string
  hour_meter: number
  status: OperationStatus
  stop_started_on?: string | null
  stop_started_at?: string | null
  stop_reason?: StopReason | null
  return_forecast_at?: string | null
  location?: string | null
  needs_refueling: boolean
  fuel_liters?: number | null
  notes?: string | null
  photo_blob?: Blob | null
  hour_meter_photo_blob?: Blob | null
  hour_meter_source?: PhotoSource
  equipment_snapshot?: EquipmentSnapshot | null
  equipment_cache_at?: string | null
}

export interface CloseRecordInput {
  closed_on: string
  closed_at: string
  closing_hour_meter: number
  closing_hour_meter_source: PhotoSource
  closing_needs_refueling: boolean
  closing_fuel_liters?: number | null
  closing_hour_meter_photo_blob: Blob
}

export interface DashboardCacheEntry {
  user_id: number
  records: OperationRecord[]
  cached_at: string
}

export interface AvatarCacheEntry {
  user_id: number
  url: string
  blob: Blob
  cached_at: string
}

export interface SessionInfo {
  token: string | null
  user: User | null
  deviceName: string
}

export interface SyncResult {
  sent: number
  failed: number
  remaining: number
  accountInactive?: boolean
}

export interface SyncProgress {
  sent: number
  failed: number
  total: number
}
