<script setup lang="ts">
import { ref } from 'vue'
import { login, setApiToken } from '../api'
import BotaoInstalar from '../components/BotaoInstalar.vue'
import MarcaOmr from '../components/MarcaOmr.vue'
import { getSetting, saveSession } from '../settings'
import type { Session } from '../types'

withDefaults(
  defineProps<{
    installable?: boolean
  }>(),
  { installable: false },
)

const emit = defineEmits<{
  loggedIn: [session: Session]
  install: []
}>()

const email = ref('')
const senha = ref('')
const erro = ref<string | null>(null)
const enviando = ref(false)

async function enviar(): Promise<void> {
  erro.value = null

  if (!email.value.trim() || !senha.value) {
    erro.value = 'Informe o e-mail e a senha.'
    return
  }

  enviando.value = true

  try {
    const aparelho =
      (await getSetting<string>('device_name', 'aplicativo-de-campo')) ||
      'aplicativo-de-campo'
    const data = await login(email.value.trim(), senha.value, aparelho)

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

      <label class="campo">
        <span>Senha</span>
        <input
          v-model="senha"
          type="password"
          autocomplete="current-password"
          required
        />
      </label>

      <p v-if="erro" class="mensagem-erro" role="alert">{{ erro }}</p>

      <div class="linha-acao">
        <button
          class="botao botao-primario botao-entrar"
          type="submit"
          :disabled="enviando"
        >
          {{ enviando ? 'Entrando…' : 'Entrar' }}
        </button>

        <BotaoInstalar
          v-if="installable"
          variante="login"
          :tamanho="48"
          @click="emit('install')"
        />
      </div>
    </form>
  </main>
</template>
