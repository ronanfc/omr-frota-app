import { getDatabase } from './db'
import type {
  AvatarCacheEntry,
  DashboardCacheEntry,
  OperationRecord,
  SessionInfo,
  User,
} from './types'

const TOKEN = 'token'
const USER = 'user'
const DEVICE_NAME = 'device_name'

/**
 * A API pode ficar na mesma origem (desenvolvimento com proxy) ou em outra
 * origem, configurada no build por `VITE_API_BASE_URL`. O endereço do
 * servidor é configuração do sistema (deploy), não um campo de tela; por
 * isso não há domínio de produção literal no repositório.
 */
export function apiBaseUrl(): string {
  const configurada = import.meta.env.VITE_API_BASE_URL?.trim()

  if (!configurada) {
    return '/api/v1'
  }

  return configurada.replace(/\/+$/, '')
}

export async function getSetting<T = unknown>(
  chave: string,
  padrao: T | null = null,
): Promise<T | null> {
  const db = await getDatabase()
  const valor = await db.get('settings', chave)

  return valor === undefined ? padrao : (valor as T)
}

export async function setSetting(chave: string, valor: unknown): Promise<void> {
  const db = await getDatabase()
  await db.put('settings', valor, chave)
}

export async function deleteSetting(chave: string): Promise<void> {
  const db = await getDatabase()
  await db.delete('settings', chave)
}

export async function getSession(): Promise<SessionInfo> {
  const [token, user, aparelho] = await Promise.all([
    getSetting<string>(TOKEN),
    getSetting<User>(USER),
    getSetting<string>(DEVICE_NAME, 'aplicativo-de-campo'),
  ])

  return {
    token: token ?? null,
    user: user ?? null,
    deviceName: aparelho ?? 'aplicativo-de-campo',
  }
}

export async function saveSession({
  token,
  user,
}: {
  token?: string | null
  user?: User
}): Promise<void> {
  if (token !== undefined) {
    await setSetting(TOKEN, token)
  }

  if (user !== undefined) {
    await setSetting(USER, user)
  }
}

/** Atualiza os dados do usuário mantendo token e endereço. */
export async function saveUser(user: User): Promise<void> {
  await setSetting(USER, user)
}

/**
 * Limpa tudo que pertence à sessão, sem tocar na fila de registros. O cache
 * do dashboard e a foto em cache também saem, porque são dados do usuário.
 */
export async function clearSession(userId: number | null = null): Promise<void> {
  const guardado = await getSetting<User>(USER)
  const id = userId ?? guardado?.id ?? null

  await Promise.all([deleteSetting(TOKEN), deleteSetting(USER)])

  if (id !== null) {
    const db = await getDatabase()
    await Promise.all([
      db.delete('dashboard_cache', id),
      db.delete('settings', `avatar:${id}`),
    ])
  }
}

/* ----- cache do dashboard ----- */

export async function getDashboardCache(
  userId: number,
): Promise<DashboardCacheEntry | null> {
  const db = await getDatabase()
  return (await db.get('dashboard_cache', userId)) ?? null
}

export async function saveDashboardCache(
  userId: number,
  records: OperationRecord[],
): Promise<DashboardCacheEntry> {
  const db = await getDatabase()
  const entrada: DashboardCacheEntry = {
    user_id: userId,
    records,
    cached_at: new Date().toISOString(),
  }

  await db.put('dashboard_cache', entrada)

  return entrada
}

export async function clearDashboardCache(userId: number): Promise<void> {
  const db = await getDatabase()
  await db.delete('dashboard_cache', userId)
}

/* ----- cache da foto do operador ----- */

export async function getAvatarCache(
  userId: number,
): Promise<AvatarCacheEntry | null> {
  return getSetting<AvatarCacheEntry>(`avatar:${userId}`)
}

export async function saveAvatarCache(
  userId: number,
  { url, blob }: { url: string; blob: Blob },
): Promise<void> {
  await setSetting(`avatar:${userId}`, {
    user_id: userId,
    url,
    blob,
    cached_at: new Date().toISOString(),
  } satisfies AvatarCacheEntry)
}

export async function clearAvatarCache(userId: number): Promise<void> {
  await deleteSetting(`avatar:${userId}`)
}
