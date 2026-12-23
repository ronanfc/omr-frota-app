export type Plataforma = 'ios' | 'android' | 'desktop'

export type Navegador =
  | 'safari'
  | 'chrome'
  | 'firefox'
  | 'edge'
  | 'opera'
  | 'outro'

export interface AmbienteInstalacao {
  plataforma: Plataforma
  navegador: Navegador
  movel: boolean
  instalado: boolean
  seguro: boolean
}

export interface EntradaAmbiente {
  userAgent?: string
  maxTouchPoints?: number
  standalone?: boolean
  displayModeStandalone?: boolean
  isSecureContext?: boolean
}

export type IconePasso = 'share' | 'add' | 'menu' | 'safari' | 'copy' | 'install'

export interface PassoInstalacao {
  icone: IconePasso
  texto: string
}

export type CenarioGuia = 'ios-safari' | 'ios-outro' | 'android' | 'desktop'

export type AcaoGuia = 'copiar' | 'safari'

export interface GuiaInstalacao {
  cenario: CenarioGuia
  titulo: string
  resumo: string
  passos: PassoInstalacao[]
  acoes: AcaoGuia[]
  mostrarLink: boolean
}

function detectarNavegador(
  ua: string,
  plataforma: Plataforma,
): Navegador {
  if (plataforma === 'ios') {
    if (/CriOS\//i.test(ua)) {
      return 'chrome'
    }

    if (/FxiOS\//i.test(ua)) {
      return 'firefox'
    }

    if (/EdgiOS\//i.test(ua)) {
      return 'edge'
    }

    if (/OPiOS\//i.test(ua)) {
      return 'opera'
    }

    const appIntegrado =
      /GSA\/|FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok/i.test(
        ua,
      )

    if (!appIntegrado && /Safari\//i.test(ua)) {
      return 'safari'
    }

    return 'outro'
  }

  if (plataforma === 'android') {
    if (/SamsungBrowser\//i.test(ua)) {
      return 'outro'
    }

    if (/EdgA\//i.test(ua)) {
      return 'edge'
    }

    if (/OPR\//i.test(ua)) {
      return 'opera'
    }

    if (/Firefox\//i.test(ua)) {
      return 'firefox'
    }

    if (/Chrome\//i.test(ua)) {
      return 'chrome'
    }

    return 'outro'
  }

  if (/Edg\//i.test(ua)) {
    return 'edge'
  }

  if (/OPR\//i.test(ua)) {
    return 'opera'
  }

  if (/Firefox\//i.test(ua)) {
    return 'firefox'
  }

  if (/Chrome\//i.test(ua)) {
    return 'chrome'
  }

  if (/Safari\//i.test(ua) && /Version\//i.test(ua)) {
    return 'safari'
  }

  return 'outro'
}

/**
 * Descobre plataforma e navegador para escolher o guia de instalação certo.
 * No iPhone só o Safari instala o PWA na tela de início; Chrome, Firefox,
 * Edge e navegadores de apps não têm essa opção.
 */
export function detectarAmbiente(
  entrada: EntradaAmbiente = {},
): AmbienteInstalacao {
  const nav = typeof navigator === 'undefined' ? undefined : navigator
  const win = typeof window === 'undefined' ? undefined : window
  const ua = entrada.userAgent ?? nav?.userAgent ?? ''
  const toques = entrada.maxTouchPoints ?? nav?.maxTouchPoints ?? 0

  const ios =
    /iphone|ipad|ipod/i.test(ua) ||
    (/Macintosh/i.test(ua) && toques > 1)
  const android = /android/i.test(ua)
  const plataforma: Plataforma = ios
    ? 'ios'
    : android
      ? 'android'
      : 'desktop'
  const navegador = detectarNavegador(ua, plataforma)

  const standaloneNavegador =
    entrada.standalone ??
    (nav as { standalone?: boolean } | undefined)?.standalone ??
    false
  const displayMode =
    entrada.displayModeStandalone ??
    win?.matchMedia?.('(display-mode: standalone)').matches ??
    false
  const seguro = entrada.isSecureContext ?? win?.isSecureContext ?? true

  return {
    plataforma,
    navegador,
    movel: ios || android,
    instalado: standaloneNavegador || displayMode,
    seguro,
  }
}

function nomeNavegador(navegador: Navegador): string {
  switch (navegador) {
    case 'chrome':
      return 'Chrome'
    case 'safari':
      return 'Safari'
    case 'firefox':
      return 'Firefox'
    case 'edge':
      return 'Edge'
    case 'opera':
      return 'Opera'
    default:
      return 'navegador'
  }
}

/**
 * Passo a passo de instalação de acordo com o aparelho e o navegador.
 */
export function guiaInstalacao(
  ambiente: AmbienteInstalacao,
): GuiaInstalacao {
  if (ambiente.plataforma === 'ios') {
    if (ambiente.navegador !== 'safari') {
      const nome = nomeNavegador(ambiente.navegador)

      return {
        cenario: 'ios-outro',
        titulo: 'Instale pelo Safari',
        resumo: `No iPhone, o ${nome} não instala o app na tela de início. Só o Safari faz isso.`,
        passos: [
          {
            icone: 'copy',
            texto:
              'Toque em "Abrir no Safari". O endereço desta página será copiado.',
          },
          {
            icone: 'safari',
            texto:
              'Se o Safari não abrir sozinho, abra-o e cole o endereço na barra de endereço.',
          },
          {
            icone: 'share',
            texto:
              'No Safari, toque em Compartilhar (quadrado com seta para cima).',
          },
          {
            icone: 'add',
            texto:
              'Role as opções e toque em "Adicionar à Tela de Início".',
          },
          {
            icone: 'add',
            texto:
              'Toque em "Adicionar". O ícone do app aparece na tela de início.',
          },
        ],
        acoes: ['copiar', 'safari'],
        mostrarLink: true,
      }
    }

    return {
      cenario: 'ios-safari',
      titulo: 'Instalar no iPhone',
      resumo: 'O Safari instala o app na tela de início em poucos toques.',
      passos: [
        {
          icone: 'share',
          texto:
            'Toque em Compartilhar (quadrado com seta para cima) na barra do Safari. Em versões novas do iOS ele fica ao lado do endereço; nas antigas, na barra de baixo.',
        },
        {
          icone: 'add',
          texto: 'Role as opções e toque em "Adicionar à Tela de Início".',
        },
        {
          icone: 'add',
          texto:
            'Toque em "Adicionar". O ícone do app aparece na tela de início.',
        },
      ],
      acoes: [],
      mostrarLink: false,
    }
  }

  if (ambiente.plataforma === 'android') {
    const nome = nomeNavegador(ambiente.navegador)

    return {
      cenario: 'android',
      titulo: 'Instalar no Android',
      resumo: `No ${nome}, o app pode ser adicionado direto na tela de início.`,
      passos: [
        {
          icone: 'menu',
          texto:
            ambiente.navegador === 'chrome'
              ? 'Toque no menu do Chrome (três pontos ⋮), no canto superior direito.'
              : 'Abra o menu do navegador (geralmente três pontos ⋮).',
        },
        {
          icone: 'install',
          texto:
            'Toque em "Instalar app" ou "Adicionar à tela inicial".',
        },
        {
          icone: 'add',
          texto:
            'Confirme em "Instalar". O ícone do app aparece na tela de início.',
        },
      ],
      acoes: [],
      mostrarLink: false,
    }
  }

  if (ambiente.navegador === 'firefox') {
    return {
      cenario: 'desktop',
      titulo: 'Instalar no computador',
      resumo:
        'O Firefox não instala este app como programa. Use o Chrome, o Edge ou o Safari para isso.',
      passos: [
        {
          icone: 'safari',
          texto:
            'Abra esta mesma página no Chrome, Edge ou Safari do computador.',
        },
        {
          icone: 'install',
          texto:
            'Clique em "Instalar aplicativo" e siga o guia que aparecer.',
        },
      ],
      acoes: [],
      mostrarLink: false,
    }
  }

  if (ambiente.navegador === 'safari') {
    return {
      cenario: 'desktop',
      titulo: 'Instalar no computador',
      resumo: 'No Mac, o Safari adiciona o app ao Dock.',
      passos: [
        {
          icone: 'share',
          texto:
            'No menu do Safari, escolha Arquivo → Adicionar ao Dock.',
        },
        {
          icone: 'add',
          texto:
            'Se a opção não aparecer, use o Chrome ou o Edge para instalar.',
        },
      ],
      acoes: [],
      mostrarLink: false,
    }
  }

  return {
    cenario: 'desktop',
    titulo: 'Instalar no computador',
    resumo:
      'Você pode abrir o app em uma janela própria, como um programa.',
    passos: [
      {
        icone: 'install',
        texto:
          'Clique no ícone de instalar na barra de endereço (monitor com seta) ou abra o menu do navegador e escolha "Instalar app".',
      },
      {
        icone: 'add',
        texto: 'Confirme em "Instalar".',
      },
    ],
    acoes: [],
    mostrarLink: false,
  }
}

/**
 * O iOS só abre o Safari por um esquema próprio, fora do padrão. Se o
 * aparelho bloquear, o usuário ainda tem o link copiado e os passos.
 */
export function linkAbrirNoSafari(url: string): string | null {
  if (!/^https:\/\//i.test(url)) {
    return null
  }

  return `x-safari-${url}`
}

export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      await navigator.clipboard.writeText(texto)
      return true
    }
  } catch {
    // Tenta o fallback mais antigo abaixo.
  }

  if (typeof document === 'undefined') {
    return false
  }

  try {
    const area = document.createElement('textarea')
    area.value = texto
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, texto.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}
