import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type {
  DashboardCacheEntry,
  Equipment,
  QueuedRecord,
} from './types'

export const DB_NAME = 'omr-frota'
export const DB_VERSION = 1

export interface FrotaDB extends DBSchema {
  records: {
    key: string
    value: QueuedRecord
    indexes: {
      by_user: number
      by_sync_status: string
    }
  }
  equipments: {
    key: number
    value: Equipment
  }
  settings: {
    key: string
    value: unknown
  }
  dashboard_cache: {
    key: number
    value: DashboardCacheEntry
  }
}

export function createDatabase(
  name: string = DB_NAME,
): Promise<IDBPDatabase<FrotaDB>> {
  return openDB<FrotaDB>(name, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('records')) {
        const records = db.createObjectStore('records', { keyPath: 'client_uuid' })
        records.createIndex('by_user', 'user_id')
        records.createIndex('by_sync_status', 'sync_status')
      }

      if (!db.objectStoreNames.contains('equipments')) {
        db.createObjectStore('equipments', { keyPath: 'id' })
      }

      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings')
      }

      if (!db.objectStoreNames.contains('dashboard_cache')) {
        db.createObjectStore('dashboard_cache', { keyPath: 'user_id' })
      }
    },
  })
}

let conexao: Promise<IDBPDatabase<FrotaDB>> | null = null

/** Conexão compartilhada pelos módulos do app. */
export function getDatabase(): Promise<IDBPDatabase<FrotaDB>> {
  if (!conexao) {
    conexao = createDatabase()
  }

  return conexao
}

/** Descarta a conexão em cache sem apagar os dados (usado nos testes). */
export async function resetDatabaseConnection(): Promise<void> {
  if (conexao) {
    const db = await conexao.catch(() => null)
    db?.close()
    conexao = null
  }
}

/** Apaga o banco inteiro; usado apenas pelos testes. */
export async function deleteDatabase(name: string = DB_NAME): Promise<void> {
  await resetDatabaseConnection()

  await new Promise<void>((resolve, reject) => {
    const pedido = indexedDB.deleteDatabase(name)
    pedido.onsuccess = () => resolve()
    pedido.onerror = () => reject(pedido.error)
    pedido.onblocked = () => resolve()
  })
}
