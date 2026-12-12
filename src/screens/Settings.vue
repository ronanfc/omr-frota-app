<script setup lang="ts">
import { ref } from 'vue'
import { deleteAvatar, uploadAvatar } from '../api'
import {
  clearAvatarCache,
  compressImage,
  validarArquivoImagem,
} from '../avatar'
import Avatar from '../components/Avatar.vue'
import { sairDaConta } from '../logout'
import { estaOnline, salvarNome, validarNome } from '../profile'
import { saveAvatarCache, saveUser } from '../settings'
import { mostrarToast } from '../toast'
import type { User } from '../types'

const props = defineProps<{
  user: User
  pendingCount?: number
  online?: boolean
  syncing?: boolean
}>()

const emit = defineEmits<{
  sync: []
  userUpdated: [user: User]
  loggedOut: []
  back: []
}>()

const nome = ref(props.user.name ?? '')
const erro = ref<string | null>(null)
const salvandoNome = ref(false)
const enviandoFoto = ref(false)

async function salvarPerfil(): Promise<void> {
  erro.value = null

  const invalido = validarNome(nome.value)

  if (invalido) {
    erro.value = invalido
    return
  }

  salvandoNome.value = true

  try {
    const atualizado = await salvarNome({
      nome: nome.value,
      online: props.online ?? estaOnline(),
    })

    emit('userUpdated', atualizado)
    mostrarToast('Nome atualizado.')
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status !== 401) {
      erro.value =
        falha instanceof Error
          ? falha.message
          : 'Não foi possível salvar o nome.'
    }
  } finally {
    salvandoNome.value = false
  }
}

async function trocarFoto(evento: Event): Promise<void> {
  const input = evento.target as HTMLInputElement
  const arquivo = input.files?.[0] ?? null
  input.value = ''

  erro.value = null

  if (!arquivo) {
    return
  }

  if (!(props.online ?? estaOnline())) {
    erro.value = 'A troca de foto exige conexão.'
    return
  }

  const invalido = validarArquivoImagem(arquivo)

  if (invalido) {
    erro.value = invalido
    return
  }

  enviandoFoto.value = true

  try {
    const blob = await compressImage(arquivo, {
      maxSide: 512,
      maxBytes: 2 * 1024 * 1024,
      quality: 0.85,
    })
    const resposta = await uploadAvatar(blob)
    const atualizado: User = { ...props.user, avatar_url: resposta.avatar_url }

    if (resposta.avatar_url) {
      await saveAvatarCache(props.user.id, {
        url: resposta.avatar_url,
        blob,
      })
    }

    await saveUser(atualizado)
    emit('userUpdated', atualizado)
    mostrarToast('Foto atualizada.')
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status !== 401) {
      erro.value =
        falha instanceof Error
          ? falha.message
          : 'Não foi possível enviar a foto.'
    }
  } finally {
    enviandoFoto.value = false
  }
}

async function removerFoto(): Promise<void> {
  erro.value = null

  if (!(props.online ?? estaOnline())) {
    erro.value = 'A remoção da foto exige conexão.'
    return
  }

  enviandoFoto.value = true

  try {
    await deleteAvatar()
    await clearAvatarCache(props.user.id)
    const atualizado: User = { ...props.user, avatar_url: null }

    await saveUser(atualizado)
    emit('userUpdated', atualizado)
    mostrarToast('Foto removida.')
  } catch (falha) {
    const status = (falha as { status?: number })?.status

    if (status !== 401) {
      erro.value =
        falha instanceof Error
          ? falha.message
          : 'Não foi possível remover a foto.'
    }
  } finally {
    enviandoFoto.value = false
  }
}

async function sair(): Promise<void> {
  const confirmou = await sairDaConta({
    userId: props.user.id,
    pendentes: props.pendingCount ?? 0,
    online: props.online ?? estaOnline(),
  })

  if (confirmou) {
    emit('loggedOut')
  }
}
</script>

<template>
  <section class="tela tela-ajustes">
    <div class="secao-cabecalho">
      <h1>Perfil</h1>
      <button type="button" class="link-botao" @click="emit('back')">
        Voltar
      </button>
    </div>

    <div class="cartao perfil-cartao">
      <Avatar :user="user" :size="72" />
      <div class="perfil-dados">
        <strong>{{ user.name }}</strong>
        <span class="dica">{{ user.email }}</span>
      </div>
    </div>

    <p v-if="!(online ?? estaOnline())" class="aviso aviso-offline">
      Sem conexão. Nome e foto só podem ser alterados online; os registros
      pendentes continuam guardados.
    </p>

    <p v-if="erro" class="mensagem-erro" role="alert">{{ erro }}</p>

    <form class="cartao formulario" @submit.prevent="salvarPerfil">
      <h2>Dados do operador</h2>

      <label class="campo">
        <span>Nome</span>
        <input
          v-model="nome"
          type="text"
          maxlength="120"
          :disabled="!(online ?? estaOnline()) || salvandoNome"
        />
      </label>

      <button
        class="botao botao-primario"
        type="submit"
        :disabled="!(online ?? estaOnline()) || salvandoNome"
      >
        {{ salvandoNome ? 'Salvando…' : 'Salvar nome' }}
      </button>

      <div class="campo">
        <span>Foto</span>
        <div class="foto-campo">
          <label
            class="botao botao-secundario botao-arquivo"
            :class="{ desabilitado: !(online ?? estaOnline()) }"
          >
            {{ enviandoFoto ? 'Enviando…' : user.avatar_url ? 'Trocar foto' : 'Enviar foto' }}
            <input
              type="file"
              accept="image/*"
              capture="user"
              :disabled="!(online ?? estaOnline()) || enviandoFoto"
              @change="trocarFoto"
            />
          </label>

          <button
            v-if="user.avatar_url"
            type="button"
            class="link-botao"
            :disabled="!(online ?? estaOnline()) || enviandoFoto"
            @click="removerFoto"
          >
            Remover foto
          </button>
        </div>
      </div>
    </form>

    <div class="cartao formulario">
      <h2>Sincronização</h2>
      <p class="dica">
        {{
          (pendingCount ?? 0) === 0
            ? 'Nenhum registro pendente.'
            : `${pendingCount} ${
                pendingCount === 1 ? 'registro pendente' : 'registros pendentes'
              } de envio.`
        }}
      </p>
      <button
        type="button"
        class="botao botao-secundario"
        :disabled="!(online ?? estaOnline()) || syncing"
        @click="emit('sync')"
      >
        {{
          syncing
            ? 'Enviando…'
            : (online ?? estaOnline())
              ? 'Sincronizar agora'
              : 'Sem conexão'
        }}
      </button>
    </div>

    <button type="button" class="botao botao-sair botao-largo" @click="sair">
      Sair
    </button>
  </section>
</template>
