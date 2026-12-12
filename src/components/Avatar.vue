<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { getAvatarCache, initials, sincronizarAvatar } from '../avatar'
import type { User } from '../types'

const props = withDefaults(
  defineProps<{
    user: User
    size?: number
  }>(),
  { size: 40 },
)

const url = ref<string | null>(null)
let objectUrl: string | null = null
let versao = 0

function revogar(): void {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = null
  }
}

async function carregar(): Promise<void> {
  const minhaVersao = ++versao
  revogar()
  url.value = null

  const user = props.user

  if (user?.id === null || user?.id === undefined) {
    return
  }

  const cache = await getAvatarCache(user.id)

  if (minhaVersao !== versao) {
    return
  }

  if (cache?.blob) {
    objectUrl = URL.createObjectURL(cache.blob)
    url.value = objectUrl
  }

  const entrada = await sincronizarAvatar(user)

  if (minhaVersao !== versao) {
    return
  }

  if (!entrada?.blob) {
    revogar()
    url.value = null
    return
  }

  if (!cache || entrada.url !== cache.url || !cache.blob) {
    revogar()
    objectUrl = URL.createObjectURL(entrada.blob)
    url.value = objectUrl
  }
}

watch(
  () => [props.user.id, props.user.avatar_url] as const,
  carregar,
  { immediate: true, flush: 'post' },
)

onBeforeUnmount(() => {
  versao += 1
  revogar()
})
</script>

<template>
  <img
    v-if="url"
    class="avatar"
    :style="`--avatar-size: ${size}px`"
    :src="url"
    :alt="`Foto de ${user.name}`"
  />
  <span
    v-else
    class="avatar avatar-iniciais"
    :style="`--avatar-size: ${size}px`"
    aria-hidden="true"
  >{{ initials(user.name) }}</span>
</template>
