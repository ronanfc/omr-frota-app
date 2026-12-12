import { describe, expect, it } from 'vitest'
import {
  encerramentoMenorQueAbertura,
  formatarHorimetro,
  leituraMenorQue,
  parseHourMeter,
} from './hourMeter'

describe('leitura do horímetro', () => {
  it('lê o display com h entre inteiro e fração', () => {
    expect(parseHourMeter('00481 h 49')).toBe(481.49)
    expect(parseHourMeter('00481h49')).toBe(481.49)
  })

  it('lê decimal com vírgula e com ponto', () => {
    expect(parseHourMeter('481,49')).toBe(481.49)
    expect(parseHourMeter('481.49')).toBe(481.49)
  })

  it('lê inteiro e fração de um dígito', () => {
    expect(parseHourMeter('481')).toBe(481)
    expect(parseHourMeter('00481 h 4')).toBe(481.4)
  })

  it('rejeita vazio, negativo e texto sem número', () => {
    expect(parseHourMeter('')).toBeNull()
    expect(parseHourMeter(null)).toBeNull()
    expect(parseHourMeter('-481')).toBeNull()
    expect(parseHourMeter('sem leitura')).toBeNull()
  })

  it('compara com a última leitura', () => {
    expect(leituraMenorQue(100, 120)).toBe(true)
    expect(leituraMenorQue(130, 120)).toBe(false)
    expect(leituraMenorQue(null, 120)).toBe(false)
    expect(leituraMenorQue(100, null)).toBe(false)
  })

  it('compara abertura e encerramento', () => {
    expect(encerramentoMenorQueAbertura(120, 100)).toBe(true)
    expect(encerramentoMenorQueAbertura(120, 120)).toBe(false)
  })

  it('formata para exibição', () => {
    expect(formatarHorimetro(481.49)).toBe('481,49')
    expect(formatarHorimetro(null)).toBe('')
  })
})
