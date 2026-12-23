import { describe, expect, it, vi } from 'vitest'
import {
  copiarTexto,
  detectarAmbiente,
  guiaInstalacao,
  linkAbrirNoSafari,
} from './install'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.6723.90 Mobile/15E148 Safari/604.1'

const IPHONE_FIREFOX =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/131.0 Mobile/15E148 Safari/605.1.15'

const IPHONE_EDGE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/130.0 Mobile/15E148 Safari/605.1.15'

const IPHONE_INSTAGRAM =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0.0.0 Safari/604.1'

const IPAD_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'

const ANDROID_SAMSUNG =
  'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'

const DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'

const DESKTOP_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

const DESKTOP_FIREFOX =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0'

describe('detecção de ambiente', () => {
  it('identifica iPhone com Safari, Chrome, Firefox e Edge', () => {
    expect(detectarAmbiente({ userAgent: IPHONE_SAFARI })).toMatchObject({
      plataforma: 'ios',
      navegador: 'safari',
      movel: true,
    })
    expect(detectarAmbiente({ userAgent: IPHONE_CHROME })).toMatchObject({
      plataforma: 'ios',
      navegador: 'chrome',
    })
    expect(detectarAmbiente({ userAgent: IPHONE_FIREFOX })).toMatchObject({
      plataforma: 'ios',
      navegador: 'firefox',
    })
    expect(detectarAmbiente({ userAgent: IPHONE_EDGE })).toMatchObject({
      plataforma: 'ios',
      navegador: 'edge',
    })
  })

  it('não confunde o navegador integrado do Instagram com o Safari', () => {
    const ambiente = detectarAmbiente({ userAgent: IPHONE_INSTAGRAM })

    expect(ambiente.plataforma).toBe('ios')
    expect(ambiente.navegador).toBe('outro')
  })

  it('reconhece iPad com user-agent de Mac e toque', () => {
    expect(
      detectarAmbiente({ userAgent: IPAD_SAFARI, maxTouchPoints: 5 }),
    ).toMatchObject({ plataforma: 'ios', navegador: 'safari', movel: true })
  })

  it('identifica Android e desktop', () => {
    expect(detectarAmbiente({ userAgent: ANDROID_CHROME })).toMatchObject({
      plataforma: 'android',
      navegador: 'chrome',
      movel: true,
    })
    expect(detectarAmbiente({ userAgent: ANDROID_SAMSUNG })).toMatchObject({
      plataforma: 'android',
      navegador: 'outro',
    })
    expect(detectarAmbiente({ userAgent: DESKTOP_CHROME })).toMatchObject({
      plataforma: 'desktop',
      navegador: 'chrome',
      movel: false,
    })
    expect(detectarAmbiente({ userAgent: DESKTOP_SAFARI })).toMatchObject({
      plataforma: 'desktop',
      navegador: 'safari',
    })
    expect(detectarAmbiente({ userAgent: DESKTOP_FIREFOX })).toMatchObject({
      plataforma: 'desktop',
      navegador: 'firefox',
    })
  })

  it('detecta app instalado e contexto seguro', () => {
    expect(
      detectarAmbiente({
        userAgent: IPHONE_SAFARI,
        displayModeStandalone: true,
      }).instalado,
    ).toBe(true)
    expect(
      detectarAmbiente({
        userAgent: IPHONE_SAFARI,
        standalone: true,
      }).instalado,
    ).toBe(true)
    expect(
      detectarAmbiente({
        userAgent: IPHONE_CHROME,
        isSecureContext: false,
      }).seguro,
    ).toBe(false)
  })
})

describe('guia de instalação', () => {
  it('no Chrome do iPhone manda abrir pelo Safari e copiar o link', () => {
    const guia = guiaInstalacao(
      detectarAmbiente({ userAgent: IPHONE_CHROME }),
    )

    expect(guia.cenario).toBe('ios-outro')
    expect(guia.titulo).toContain('Safari')
    expect(guia.resumo).toContain('Chrome')
    expect(guia.resumo).toContain('Safari')
    expect(guia.acoes).toEqual(['copiar', 'safari'])
    expect(guia.mostrarLink).toBe(true)
    expect(guia.passos.some((passo) => /Adicionar à Tela de Início/.test(passo.texto))).toBe(true)
  })

  it('no Safari do iPhone ensina o botão Compartilhar', () => {
    const guia = guiaInstalacao(
      detectarAmbiente({ userAgent: IPHONE_SAFARI }),
    )

    expect(guia.cenario).toBe('ios-safari')
    expect(guia.acoes).toEqual([])
    expect(guia.passos[0]!.icone).toBe('share')
    expect(guia.passos.map((passo) => passo.texto).join(' ')).toContain(
      'Adicionar à Tela de Início',
    )
  })

  it('no Android ensina o menu e a opção de instalar', () => {
    const guia = guiaInstalacao(
      detectarAmbiente({ userAgent: ANDROID_CHROME }),
    )

    expect(guia.cenario).toBe('android')
    expect(guia.passos[0]!.icone).toBe('menu')
    expect(guia.passos.map((passo) => passo.texto).join(' ')).toContain(
      'Instalar app',
    )
  })

  it('no desktop orienta o ícone de instalar ou o menu', () => {
    const guia = guiaInstalacao(
      detectarAmbiente({ userAgent: DESKTOP_CHROME }),
    )

    expect(guia.cenario).toBe('desktop')
    expect(guia.passos[0]!.icone).toBe('install')
  })
})

describe('abrir no Safari e copiar link', () => {
  it('monta o esquema x-safari só para HTTPS', () => {
    expect(linkAbrirNoSafari('https://omr.example/')).toBe(
      'x-safari-https://omr.example/',
    )
    expect(linkAbrirNoSafari('http://192.168.2.19/')).toBeNull()
  })

  it('copia pelo clipboard quando disponível', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    try {
      expect(await copiarTexto('https://omr.example/')).toBe(true)
      expect(writeText).toHaveBeenCalledWith('https://omr.example/')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('devolve false quando não há como copiar', async () => {
    vi.stubGlobal('navigator', {})

    try {
      expect(await copiarTexto('https://omr.example/')).toBe(false)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
