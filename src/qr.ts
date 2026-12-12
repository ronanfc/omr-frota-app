const FORMATO_EQUIPAMENTO =
  /^OMR-FROTA(?:\s*:\s*|\s+)([0-9a-f]{8})(?:\s*-\s*[\s\S]*)?$/i

/** Normaliza o código curto para comparar com o cache. */
export function normalizarShortCode(valor: string | null | undefined): string {
  return String(valor ?? '').trim().toUpperCase()
}

/**
 * Extrai o `short_code` de um QR no formato `OMR-FROTA 38A29FD7 - Pérola`.
 * O prefixo é obrigatório; o nome é informativo e é descartado. O formato
 * antigo com `:` continua aceito para etiquetas já impressas.
 */
export function parseEquipmentQr(payload: string | null | undefined): string | null {
  const texto = String(payload ?? '').trim()

  if (texto === '') {
    return null
  }

  const encontrado = texto.match(FORMATO_EQUIPAMENTO)

  return encontrado ? encontrado[1]!.toUpperCase() : null
}
