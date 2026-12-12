import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  lerModoTema,
  observarPreferenciaSistema,
  resolverTema,
  salvarModoTema,
  TEMA_STORAGE_KEY,
  type ArmazenamentoTema,
} from './theme'

function criarArmazenamento(inicial: string | null = null): ArmazenamentoTema {
  let valor = inicial

  return {
    getItem: () => valor,
    setItem: (_chave, novo) => {
      valor = novo
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('resolução do tema', () => {
  it('segue a preferência do sistema no modo sistema', () => {
    expect(resolverTema('sistema', true)).toBe('escuro')
    expect(resolverTema('sistema', false)).toBe('claro')
  })

  it('ignora a preferência do sistema quando o modo é explícito', () => {
    expect(resolverTema('claro', true)).toBe('claro')
    expect(resolverTema('claro', false)).toBe('claro')
    expect(resolverTema('escuro', true)).toBe('escuro')
    expect(resolverTema('escuro', false)).toBe('escuro')
  })
})

describe('preferência salva no aparelho', () => {
  it('devolve o modo válido que está guardado', () => {
    expect(lerModoTema(criarArmazenamento('claro'))).toBe('claro')
    expect(lerModoTema(criarArmazenamento('escuro'))).toBe('escuro')
    expect(lerModoTema(criarArmazenamento('sistema'))).toBe('sistema')
  })

  it('cai no sistema quando não há valor ou o valor é inválido', () => {
    expect(lerModoTema(criarArmazenamento(null))).toBe('sistema')
    expect(lerModoTema(criarArmazenamento('automatico'))).toBe('sistema')
    expect(lerModoTema(null)).toBe('sistema')
  })

  it('grava o modo com a chave do aplicativo', () => {
    const armazenamento = criarArmazenamento()
    const setItem = vi.spyOn(armazenamento, 'setItem')

    expect(salvarModoTema('escuro', armazenamento)).toBe(true)
    expect(setItem).toHaveBeenCalledWith(TEMA_STORAGE_KEY, 'escuro')
    expect(lerModoTema(armazenamento)).toBe('escuro')
  })

  it('não quebra quando o armazenamento está bloqueado', () => {
    const bloqueado: ArmazenamentoTema = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
    }

    expect(lerModoTema(bloqueado)).toBe('sistema')
    expect(salvarModoTema('claro', bloqueado)).toBe(false)
  })
})

describe('observação da preferência do sistema', () => {
  it('avisa na mudança e remove o listener ao encerrar', () => {
    const ouvintes = new Set<() => void>()
    const remover = vi.fn((_tipo: string, ouvinte: () => void) => {
      ouvintes.delete(ouvinte)
    })
    const media = {
      matches: false,
      addEventListener: vi.fn((_tipo: string, ouvinte: () => void) => {
        ouvintes.add(ouvinte)
      }),
      removeEventListener: remover,
    }

    vi.stubGlobal('window', {
      matchMedia: vi.fn(() => media),
    })

    const aoMudar = vi.fn()
    const parar = observarPreferenciaSistema(aoMudar)

    for (const ouvinte of ouvintes) {
      ouvinte()
    }

    expect(aoMudar).toHaveBeenCalledTimes(1)

    parar()

    expect(remover).toHaveBeenCalledWith('change', expect.any(Function))
    expect(ouvintes.size).toBe(0)
  })
})
