<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits<{
  scan: [payload: string]
  error: [message: string]
  close: []
}>()

interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>>
}

type BarcodeDetectorCtor = new (options: {
  formats: string[]
}) => BarcodeDetectorLike

const video = ref<HTMLVideoElement | null>(null)
const mensagem = ref('Aponte a câmera para o QR da máquina.')
const ativo = ref(true)

let stream: MediaStream | null = null
let animacao = 0
let detector: BarcodeDetectorLike | null = null

function parar(): void {
  ativo.value = false

  if (animacao) {
    cancelAnimationFrame(animacao)
    animacao = 0
  }

  stream?.getTracks().forEach((track) => track.stop())
  stream = null
}

async function quadro(): Promise<void> {
  if (!ativo.value || !video.value || !detector) {
    return
  }

  try {
    const codigos = await detector.detect(video.value)
    const bruto = codigos[0]?.rawValue?.trim()

    if (bruto) {
      parar()
      emit('scan', bruto)
      return
    }
  } catch {
    // Um quadro ruim não interrompe a leitura.
  }

  animacao = requestAnimationFrame(() => {
    void quadro()
  })
}

async function iniciar(): Promise<void> {
  const Construtor = (
    globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
  ).BarcodeDetector

  if (!Construtor) {
    const texto = 'Este navegador não tem leitor de QR. Use o modo manual.'
    mensagem.value = texto
    emit('error', texto)
    return
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })

    if (!video.value) {
      return
    }

    video.value.srcObject = stream
    await video.value.play()

    detector = new Construtor({ formats: ['qr_code'] })
    void quadro()
  } catch {
    const texto =
      'Não foi possível abrir a câmera. Verifique a permissão ou use o modo manual.'
    mensagem.value = texto
    emit('error', texto)
  }
}

onMounted(() => {
  void iniciar()
})

onBeforeUnmount(parar)
</script>

<template>
  <div class="scanner-fundo" role="dialog" aria-modal="true" aria-label="Ler QR do equipamento">
    <div class="scanner-caixa">
      <div class="scanner-topo">
        <strong>Ler QR do equipamento</strong>
        <button type="button" class="scanner-fechar" aria-label="Fechar leitor" @click="emit('close')">
          ✕
        </button>
      </div>

      <div class="scanner-video">
        <video ref="video" muted playsinline />
        <div class="scanner-mira" aria-hidden="true"></div>
      </div>

      <p class="scanner-dica">{{ mensagem }}</p>
      <button type="button" class="botao botao-secundario botao-largo" @click="emit('close')">
        Usar o modo manual
      </button>
    </div>
  </div>
</template>

<style scoped>
.scanner-fundo {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(15 23 42 / 88%);
  padding: 1rem;
}

.scanner-caixa {
  width: 100%;
  max-width: 26rem;
  border-radius: 1rem;
  background: #0f172a;
  padding: 1rem;
  color: white;
}

.scanner-topo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.scanner-fechar {
  border: 0;
  background: transparent;
  color: white;
  font-size: 1.25rem;
  cursor: pointer;
}

.scanner-video {
  position: relative;
  overflow: hidden;
  border-radius: 0.75rem;
  background: black;
  aspect-ratio: 3 / 4;
}

.scanner-video video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.scanner-mira {
  position: absolute;
  inset: 18%;
  border: 2px solid rgb(255 255 255 / 85%);
  border-radius: 0.75rem;
  box-shadow: 0 0 0 9999px rgb(0 0 0 / 35%);
}

.scanner-dica {
  margin: 0.75rem 0;
  font-size: 0.9rem;
  color: rgb(226 232 240);
}
</style>
