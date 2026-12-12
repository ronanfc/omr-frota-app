export type ModoTema = 'claro' | 'escuro' | 'sistema'
export type TemaResolvido = 'claro' | 'escuro'

export const TEMA_STORAGE_KEY = 'omr-frota:tema'
export const TEMA_PADRAO: ModoTema = 'sistema'

export const CORES_TEMA: Record<TemaResolvido, string> = {
  claro: '#f6f7f9',
  escuro: '#0b1120',
}

export interface ArmazenamentoTema {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
}

function armazenamentoPadrao(): ArmazenamentoTema | null {
  try {
    if (typeof localStorage === 'undefined') {
      return null
    }

    return localStorage
  } catch {
    return null
  }
}

export function ehModoTema(valor: unknown): valor is ModoTema {
  return valor === 'claro' || valor === 'escuro' || valor === 'sistema'
}

/** O tema aplicado depende do modo escolhido e da preferência do aparelho. */
export function resolverTema(
  modo: ModoTema,
  prefereEscuro: boolean,
): TemaResolvido {
  if (modo === 'claro') {
    return 'claro'
  }

  if (modo === 'escuro') {
    return 'escuro'
  }

  return prefereEscuro ? 'escuro' : 'claro'
}

export function prefereEsquemaEscuro(): boolean {
  try {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

/** Lê o modo salvo no aparelho; qualquer falha cai no padrão do sistema. */
export function lerModoTema(
  armazenamento: ArmazenamentoTema | null = armazenamentoPadrao(),
): ModoTema {
  if (!armazenamento) {
    return TEMA_PADRAO
  }

  try {
    const valor = armazenamento.getItem(TEMA_STORAGE_KEY)

    return ehModoTema(valor) ? valor : TEMA_PADRAO
  } catch {
    return TEMA_PADRAO
  }
}

export function salvarModoTema(
  modo: ModoTema,
  armazenamento: ArmazenamentoTema | null = armazenamentoPadrao(),
): boolean {
  if (!armazenamento) {
    return false
  }

  try {
    armazenamento.setItem(TEMA_STORAGE_KEY, modo)

    return true
  } catch {
    return false
  }
}

export function aplicarTema(
  tema: TemaResolvido,
  documento: Document | null = typeof document === 'undefined'
    ? null
    : document,
): void {
  if (!documento) {
    return
  }

  const raiz = documento.documentElement
  const escuro = tema === 'escuro'

  raiz.dataset.theme = escuro ? 'dark' : 'light'
  raiz.style.colorScheme = escuro ? 'dark' : 'light'

  const meta = documento.querySelector('meta[name="theme-color"]')

  if (meta) {
    meta.setAttribute('content', CORES_TEMA[tema])
  }
}

/** Resolve, aplica no documento e devolve o tema efetivamente usado. */
export function aplicarModoTema(modo: ModoTema): TemaResolvido {
  const tema = resolverTema(modo, prefereEsquemaEscuro())
  aplicarTema(tema)

  return tema
}

export function definirModoTema(modo: ModoTema): TemaResolvido {
  salvarModoTema(modo)

  return aplicarModoTema(modo)
}

/**
 * Observa mudanças da preferência do sistema. Quem chama decide se o modo
 * atual é `sistema` antes de reaplicar.
 */
export function observarPreferenciaSistema(aoMudar: () => void): () => void {
  try {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return () => {}
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const ouvinte = (): void => {
      aoMudar()
    }

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', ouvinte)

      return () => media.removeEventListener('change', ouvinte)
    }

    media.addListener(ouvinte)

    return () => media.removeListener(ouvinte)
  } catch {
    return () => {}
  }
}
