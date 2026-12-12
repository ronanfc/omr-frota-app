import { ref } from 'vue'

export type TipoToast = 'sucesso' | 'erro' | 'info'

export interface AcaoToast {
  rotulo: string
  executar: () => void
}

export interface EstadoToast {
  mensagem: string
  tipo: TipoToast
  acao: AcaoToast | null
}

export const toast = ref<EstadoToast | null>(null)

let temporizador: ReturnType<typeof setTimeout> | null = null

function cancelarTemporizador(): void {
  if (temporizador) {
    clearTimeout(temporizador)
    temporizador = null
  }
}

export function fecharToast(): void {
  cancelarTemporizador()
  toast.value = null
}

export function mostrarToast(
  mensagem: string,
  {
    tipo = 'sucesso',
    duracao = 4000,
    acao = null,
  }: {
    tipo?: TipoToast
    duracao?: number
    acao?: AcaoToast | null
  } = {},
): void {
  cancelarTemporizador()
  toast.value = { mensagem, tipo, acao }

  temporizador = setTimeout(() => {
    toast.value = null
    temporizador = null
  }, Math.max(0, duracao))
}

export function executarAcaoToast(): void {
  const acao = toast.value?.acao ?? null
  fecharToast()
  acao?.executar()
}
