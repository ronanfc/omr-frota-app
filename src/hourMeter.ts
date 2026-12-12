function montar(inteiro: string, fracao?: string): number | null {
  const valorInteiro = Number(inteiro)

  if (!Number.isFinite(valorInteiro) || valorInteiro < 0) {
    return null
  }

  const valorFracao = fracao
    ? Number(fracao.padEnd(2, '0').slice(0, 2)) / 100
    : 0

  if (!Number.isFinite(valorFracao)) {
    return null
  }

  return Number((valorInteiro + valorFracao).toFixed(2))
}

/**
 * Lê o valor de um visor como `00481 h 49`, `00481h49`, `481,49` ou `481.49`.
 * O display usa `h` entre inteiro e fração; o app normaliza para número.
 */
export function parseHourMeter(raw: string | null | undefined): number | null {
  const texto = String(raw ?? '').trim()

  if (texto === '' || texto.startsWith('-')) {
    return null
  }

  const compacto = texto.replace(/\s+/g, '')
  const display = compacto.match(/(\d+)[hH](\d{1,2})/)

  if (display) {
    return montar(display[1]!, display[2])
  }

  const decimal = compacto.match(/(\d+)[.,](\d{1,2})/)

  if (decimal) {
    return montar(decimal[1]!, decimal[2])
  }

  const inteiro = compacto.match(/(\d+)/)

  return inteiro ? montar(inteiro[1]!) : null
}

/** A leitura é menor que a referência conhecida do equipamento. */
export function leituraMenorQue(
  leitura: number | null | undefined,
  referencia: number | null | undefined,
): boolean {
  return (
    typeof leitura === 'number' &&
    typeof referencia === 'number' &&
    Number.isFinite(leitura) &&
    Number.isFinite(referencia) &&
    leitura < referencia
  )
}

/** O horímetro de encerramento é menor que o de abertura. */
export function encerramentoMenorQueAbertura(
  abertura: number | null | undefined,
  encerramento: number | null | undefined,
): boolean {
  return leituraMenorQue(encerramento, abertura)
}

/** Formata o número para exibição em português. */
export function formatarHorimetro(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) {
    return ''
  }

  return String(valor).replace('.', ',')
}
