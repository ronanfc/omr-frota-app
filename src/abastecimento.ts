export interface RespostaAbastecimentoModal {
  needsRefueling: boolean
  fuelLiters: number | null
}

/**
 * Converte os litros digitados no modal. Vazio vira `null`; texto inválido ou
 * negativo vira `undefined` para a tela impedir a confirmação.
 */
export function parseLitros(valor: string | null | undefined): number | null | undefined {
  const texto = String(valor ?? '').trim()

  if (texto === '') {
    return null
  }

  const numero = Number(texto.replace(',', '.'))

  if (!Number.isFinite(numero) || numero < 0) {
    return undefined
  }

  return numero
}

export function rotuloSimNao(valor: boolean | null | undefined): string {
  if (valor === true) {
    return 'Sim'
  }

  if (valor === false) {
    return 'Não'
  }

  return 'Não informado'
}

export function formatarLitros(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) {
    return 'Não informado'
  }

  return `${String(valor).replace('.', ',')} L`
}
