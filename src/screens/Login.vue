<script setup lang="ts">
import { computed, ref } from 'vue'
import { login, setApiToken } from '../api'
import BotaoInstalar from '../components/BotaoInstalar.vue'
import MarcaOmr from '../components/MarcaOmr.vue'
import {
  salvarCredenciais,
  temCredenciaisSalvas,
  validarCredenciaisOffline,
} from '../credentials'
import { getSession, getSetting, saveSession } from '../settings'
import type { Session } from '../types'

const props = withDefaults(
  defineProps<{
    installable?: boolean
    installLabel?: string
    online?: boolean
    aviso?: string | null
  }>(),
  { installable: false, installLabel: 'Instalar aplicativo', aviso: null },
)

const emit = defineEmits<{
  loggedIn: [session: Session]
  install: []
}>()

const email = ref('')
const senha = ref('')
const senhaVisivel = ref(false)
const erro = ref<string | null>(null)
const enviando = ref(false)

const estaOnline = computed(() =>
  props.online === undefined
    ? typeof navigator === 'undefined' || navigator.onLine
    : props.online,
)

const seguro =
  typeof window === 'undefined' || window.isSecureContext !== false

async function enviar(): Promise<void> {
  erro.value = null

  if (!email.value.trim() || !senha.value) {
    erro.value = 'Informe o e-mail e a senha.'
    return
  }

  enviando.value = true

  try {
    const emailLimpo = email.value.trim()

    if (!estaOnline.value) {
      const credenciais = await validarCredenciaisOffline(
        emailLimpo,
        senha.value,
      )

      if (!credenciais) {
        const existem = await temCredenciaisSalvas()

        erro.value = existem
          ? 'E-mail ou senha inválidos.'
          : 'Sem conexão. Entre uma vez com internet para habilitar o acesso offline.'

        return
      }

      const guardada = await getSession()
      const token = guardada.token ?? null

      setApiToken(token)
      await saveSession({ token, user: credenciais.user })
      emit('loggedIn', { token, user: credenciais.user })

      return
    }

    const aparelho =
      (await getSetting<string>('device_name', 'aplicativo-de-campo')) ||
      'aplicativo-de-campo'
    const data = await login(emailLimpo, senha.value, aparelho)

    await salvarCredenciais(emailLimpo, senha.value, data.user)
    setApiToken(data.token)
    await saveSession({ token: data.token, user: data.user })
    emit('loggedIn', data)
  } catch (falha) {
    erro.value =
      falha instanceof Error ? falha.message : 'Não foi possível entrar.'
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <main class="tela-login">
    <div class="marca-login">
      <MarcaOmr :tamanho="52" />
    </div>

    <p class="texto-apoio">
      Entre com a conta de operador cadastrada pelo administrador no painel.
    </p>

    <p v-if="aviso" class="mensagem-aviso" role="status">{{ aviso }}</p>

    <p v-else-if="!estaOnline" class="dica">
      Sem conexão. Você pode entrar com as credenciais salvas neste aparelho.
    </p>

    <p v-if="!seguro" class="dica">
      Para instalar o app e usar a câmera no celular, acesse esta página por HTTPS.
    </p>

    <form class="cartao formulario" @submit.prevent="enviar">
      <label class="campo">
        <span>E-mail</span>
        <input
          v-model="email"
          type="email"
          inputmode="email"
          autocomplete="username"
          required
        />
      </label>

      <div class="campo">
        <label for="login-senha">Senha</label>
        <div class="campo-senha">
          <input
            id="login-senha"
            v-model="senha"
            :type="senhaVisivel ? 'text' : 'password'"
            autocomplete="current-password"
            required
          />
          <button
            type="button"
            class="campo-senha-toggle"
            :aria-label="senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'"
            :title="senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'"
            :aria-pressed="senhaVisivel"
            @click="senhaVisivel = !senhaVisivel"
          >
            <svg
              v-if="senhaVisivel"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m3 3 18 18" />
              <path d="M10.6 5.2A10.8 10.8 0 0 1 12 5c6 0 10 7 10 7a17.8 17.8 0 0 1-3.2 4.1" />
              <path d="M6.2 6.2C3.6 8 2 12 2 12s4 7 10 7c1.3 0 2.5-.3 3.6-.7" />
              <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
            </svg>
            <svg
              v-else
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>
      </div>

      <p v-if="erro" class="mensagem-erro" role="alert">{{ erro }}</p>

      <div class="linha-acao">
        <button
          class="botao botao-primario botao-entrar"
          type="submit"
          :disabled="enviando"
        >
          {{ enviando ? 'Entrando…' : estaOnline ? 'Entrar' : 'Entrar offline' }}
        </button>

        <BotaoInstalar
          v-if="installable"
          variante="login"
          :tamanho="48"
          :rotulo="installLabel"
          @click="emit('install')"
        />
      </div>
    </form>
  </main>
</template>
