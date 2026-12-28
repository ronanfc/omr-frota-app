import { createApp } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import './styles.css'
import { iniciarVerificacaoAtualizacao } from './updateCheck'

let pararVerificacaoAtualizacao: (() => void) | null = null

registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new Event('pwa-offline-ready'))
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) {
      return
    }

    pararVerificacaoAtualizacao?.()
    pararVerificacaoAtualizacao = iniciarVerificacaoAtualizacao({
      registro: registration,
    })
  },
})

// O evento só existe no Chrome/Android e precisa ser guardado para o botão
// "Instalar" do app.
window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault()
  window.__installPrompt = evento as BeforeInstallPromptEvent
  window.dispatchEvent(new Event('pwa-installable'))
})

window.addEventListener('appinstalled', () => {
  window.__installPrompt = null
})

const raiz = document.getElementById('root')

if (raiz) {
  createApp(App).mount(raiz)
}
