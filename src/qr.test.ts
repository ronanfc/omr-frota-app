import { describe, expect, it } from 'vitest'
import { normalizarShortCode, parseEquipmentQr } from './qr'

describe('QR do equipamento', () => {
  it('extrai o código do formato OMR-FROTA com espaço', () => {
    expect(parseEquipmentQr('OMR-FROTA 38A29FD7 - Pérola')).toBe('38A29FD7')
    expect(parseEquipmentQr('OMR-FROTA 38A29FD7')).toBe('38A29FD7')
  })

  it('aceita o formato antigo com dois-pontos', () => {
    expect(parseEquipmentQr('OMR-FROTA:38A29FD7-Pérola')).toBe('38A29FD7')
  })

  it('aceita caixa indiferente', () => {
    expect(parseEquipmentQr('omr-frota:38a29fd7-pérola')).toBe('38A29FD7')
  })

  it('aceita o código sem o nome', () => {
    expect(parseEquipmentQr('OMR-FROTA:38A29FD7')).toBe('38A29FD7')
  })

  it('aceita espaços ao redor do hífen', () => {
    expect(parseEquipmentQr('OMR-FROTA:38A29FD7 - Pérola')).toBe('38A29FD7')
  })

  it('descarta o nome mesmo com hífen', () => {
    expect(parseEquipmentQr('OMR-FROTA:38A29FD7-Pérola-2026')).toBe('38A29FD7')
  })

  it('rejeita QR sem o prefixo', () => {
    expect(parseEquipmentQr('38A29FD7')).toBeNull()
    expect(parseEquipmentQr('Pérola')).toBeNull()
  })

  it('rejeita código fora do formato', () => {
    expect(parseEquipmentQr('OMR-FROTA:XYZ')).toBeNull()
    expect(parseEquipmentQr('OMR-FROTA:38A29FD')).toBeNull()
    expect(parseEquipmentQr('')).toBeNull()
    expect(parseEquipmentQr(null)).toBeNull()
  })

  it('normaliza o código para comparação', () => {
    expect(normalizarShortCode(' 38a29fd7 ')).toBe('38A29FD7')
    expect(normalizarShortCode(null)).toBe('')
  })
})
