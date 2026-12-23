import { describe, expect, it } from 'vitest'
import { formatarLitros, parseLitros, rotuloSimNao } from './abastecimento'

describe('abastecimento', () => {
  it('converte litros opcionais aceitando vírgula ou ponto', () => {
    expect(parseLitros('')).toBeNull()
    expect(parseLitros('   ')).toBeNull()
    expect(parseLitros('10,5')).toBe(10.5)
    expect(parseLitros('8.25')).toBe(8.25)
    expect(parseLitros('0')).toBe(0)
  })

  it('rejeita litros inválidos ou negativos', () => {
    expect(parseLitros('abc')).toBeUndefined()
    expect(parseLitros('-2')).toBeUndefined()
  })

  it('formata a resposta Sim/Não e os litros para exibição', () => {
    expect(rotuloSimNao(true)).toBe('Sim')
    expect(rotuloSimNao(false)).toBe('Não')
    expect(rotuloSimNao(undefined)).toBe('Não informado')
    expect(formatarLitros(10.5)).toBe('10,5 L')
    expect(formatarLitros(null)).toBe('Não informado')
  })
})
