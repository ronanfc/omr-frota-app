<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { login, me, setApiToken, setUnauthorizedHandler, verifyPassword } from './api'
import { startAutoSync } from './autoSync'
import Avatar from './components/Avatar.vue'
import BotaoInstalar from './components/BotaoInstalar.vue'
import ContaInativaModal from './components/ContaInativaModal.vue'
import InstallGuide from './components/InstallGuide.vue'
import MarcaOmr from './components/MarcaOmr.vue'
import Toast from './components/Toast.vue'
import {
  lerCredenciais,
  limparCredenciais,
  salvarCredenciais,
  type Credenciais,
} from './credentials'
import { getEquipmentsCachedAt } from './equipments'
import { prepararDadosOffline } from './offline'
import { detectarAmbiente } from './install'
import { sairDaConta } from './logout'
import { countPendingForUser } from './queue'
import {
  clearSession,
  getSession,
  getSetting,
  saveSession,
  saveUser,
} from './settings'
import { syncPending } from './sync'
import Dashboard from './screens/Dashboard.vue'
import History from './screens/History.vue'
import Login from './screens/Login.vue'
import NewRecord from './screens/NewRecord.vue'
import Settings from './screens/Settings.vue'
import {
  aplicarModoTema,
  definirModoTema,
  lerModoTema,
  observarPreferenciaSistema,
  type ModoTema,
} from './theme'
import { mostrarToast } from './toast'
import type { Session, SyncResult, User } from './types'

type Tela = 'home' | 'new' | 'history' | 'settings'

const ABAS: { id: Exclude<Tela, 'settings'>; rotulo: string; icone: string }[] = [
  { id: 'home', rotulo: 'Início', icone: '⌂' },
  { id: 'new', rotulo: 'Novo registro', icone: '+' },
  { id: 'history', rotulo: 'Histórico', icone: '☰' },
]

const MODOS_TEMA: { id: ModoTema; rotulo: string }[] = [
  { id: 'claro', rotulo: 'Tema claro' },
  { id: 'escuro', rotulo: 'Tema escuro' },
  { id: 'sistema', rotulo: 'Tema do sistema' },
]

const iniciando = ref(true)
const sessao = ref<Session | null>(null)
const tela = ref<Tela>('home')
const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const pendentes = ref(0)
const sincronizando = ref(false)
const atualizacao = ref(0)
const instalavel = ref(false)
const menuAberto = ref(false)
const modoTema = ref<ModoTema>(lerModoTema())
const avatarRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)
const avisoLogin = ref<string | null>(null)
const revalidando = ref(false)
const contaInativa = ref(false)

const ambiente = detectarAmbiente()
const jaInstalado = ref(ambiente.instalado)
const guiaInstalacao = ref(false)
const offlinePronto = ref(false)
const equipamentosCacheEm = ref<string | null>(null)
let avisoOfflineProntoMostrado = false
const urlAtual =
  typeof window === 'undefined' ? '' : window.location.href
const mostrarInstalar = computed(
  () => instalavel.value || (ambiente.movel && !jaInstalado.value),
)

const emAjustes = computed(() => tela.value === 'settings')

const limparOuvintes: (() => void)[] = []

aplicarModoTema(modoTema.value)

async function abrir(): Promise<void> {
  const guardada = await getSession()

  if (guardada.user) {
    setApiToken(guardada.token)
    sessao.value = { token: guardada.token, user: guardada.user }

    if (typeof navigator === 'undefined' || navigator.onLine) {
      await revalidarSessaoOnline()
    }
  }

  iniciando.value = false
}

async function entrarComCredenciais(credenciais: Credenciais): Promise<void> {
  const aparelho =
    (await getSetting<string>('device_name', 'aplicativo-de-campo')) ||
    'aplicativo-de-campo'
  const data = await login(credenciais.email, credenciais.senha, aparelho)

  setApiToken(data.token)
  await saveSession({ token: data.token, user: data.user })

  try {
    await salvarCredenciais(credenciais.email, credenciais.senha, data.user)
  } catch {
    // A sessão online continua válida mesmo sem regravar o offline.
  }

  sessao.value = data
  contaInativa.value = false
  avisoLogin.value = null
}

async function encerrarSessaoInvalida({
  limpar = true,
  mensagem = 'Sua senha ou conta mudou. Entre novamente.',
}: { limpar?: boolean; mensagem?: string } = {}): Promise<void> {
  await clearSession()

  if (limpar) {
    await limparCredenciais()
  }

  setApiToken(null)
  sessao.value = null
  tela.value = 'home'
  menuAberto.value = false
  avisoLogin.value = mensagem
}

async function confirmarContaInativa(): Promise<void> {
  contaInativa.value = false
  await encerrarSessaoInvalida({
    limpar: true,
    mensagem: 'Usuário não está mais ativo. Procure o administrador.',
  })
}

/**
 * Quando o app volta a ficar online, confere se a senha guardada ainda é a
 * mesma. O endpoint de verificação não cria outro token; se a sessão não
 * tiver token (login offline), faz o login normal para obter um.
 */
async function revalidarSessaoOnline(): Promise<void> {
  if (revalidando.value || !sessao.value) {
    return
  }

  revalidando.value = true

  try {
    const credenciais = await lerCredenciais()

    if (!credenciais) {
      // Sessão antiga, criada antes do login offline existir: só confere
      // o token; não há senha guardada para comparar.
      if (sessao.value.token) {
        try {
          const atual = await me()
          await saveUser(atual)
          sessao.value = { token: sessao.value.token, user: atual }
        } catch {
          // 401 é tratado pelo handler; falha de rede mantém a sessão.
        }
      }

      return
    }

    if (sessao.value.token) {
      try {
        await verifyPassword(credenciais.senha)
        const atual = await me()
        await saveUser(atual)
        await salvarCredenciais(atual.email, credenciais.senha, atual)
        sessao.value = { token: sessao.value.token, user: atual }
        avisoLogin.value = null
      } catch (falha) {
        const status = (falha as { status?: number })?.status
        const inativa =
          (falha as { accountInactive?: boolean })?.accountInactive === true ||
          contaInativa.value

        if (inativa) {
          contaInativa.value = true

          return
        }

        if (status === 401) {
          await encerrarSessaoInvalida({
            limpar: false,
            mensagem: 'Sua sessão expirou. Entre novamente.',
          })
        } else if (status === 422 || status === 403) {
          await encerrarSessaoInvalida()
        }
      }

      return
    }

    // Sessão criada offline (por exemplo, depois de sair da conta): ao
    // voltar a conexão, faz o login normal para obter um token.
    try {
      await entrarComCredenciais(credenciais)
    } catch (falha) {
      const status = (falha as { status?: number })?.status

      if ((falha as { accountInactive?: boolean })?.accountInactive === true) {
        contaInativa.value = true

        return
      }

      if (status === 401 || status === 422 || status === 403) {
        await encerrarSessaoInvalida()
      }
    }
  } finally {
    revalidando.value = false
  }
}

function marcarOfflinePronto(avisar: boolean): void {
  if (offlinePronto.value) {
    return
  }

  offlinePronto.value = true

  if (avisar && !avisoOfflineProntoMostrado) {
    avisoOfflineProntoMostrado = true
    mostrarToast(
      'Aplicativo guardado no aparelho. Já pode usar sem internet.',
      { tipo: 'sucesso', duracao: 6000 },
    )
  }
}

/**
 * Depois do login (ou ao voltar a conexão) guarda a lista de equipamentos
 * para o QR e o formulário funcionarem offline, e pede armazenamento
 * persistente para o navegador não apagar a fila e as fotos.
 */
async function prepararOffline(): Promise<void> {
  if (!sessao.value?.token || !online.value || contaInativa.value) {
    return
  }

  const resultado = await prepararDadosOffline()
  equipamentosCacheEm.value = resultado.atualizado_em
}

async function atualizarPendentes(): Promise<void> {
  if (!sessao.value?.user?.id) {
    pendentes.value = 0
    return
  }

  pendentes.value = await countPendingForUser(sessao.value.user.id)
}

async function sincronizar({ silencioso = false } = {}): Promise<void> {
  if (!sessao.value?.user?.id || !sessao.value.token || contaInativa.value) {
    return
  }

  sincronizando.value = true

  try {
    const resultado: SyncResult = await syncPending({
      userId: sessao.value.user.id,
      online: online.value,
    })

    if (resultado.accountInactive) {
      contaInativa.value = true
      atualizacao.value += 1

      return
    }

    if (!silencioso) {
      mostrarToast(
        resultado.remaining > 0
          ? `${resultado.sent} enviado(s), ${resultado.remaining} pendente(s).`
          : `${resultado.sent} registro(s) enviado(s).`,
        { tipo: resultado.remaining > 0 ? 'info' : 'sucesso' },
      )
    } else if (resultado.sent > 0) {
      mostrarToast(
        resultado.remaining > 0
          ? `${resultado.sent} enviado(s) automaticamente, ${resultado.remaining} pendente(s).`
          : `${resultado.sent} registro(s) enviado(s) automaticamente.`,
        {
          tipo: resultado.remaining > 0 ? 'info' : 'sucesso',
          duracao: 4000,
        },
      )
    }

    atualizacao.value += 1
  } catch (falha) {
    if (!silencioso) {
      mostrarToast(
        falha instanceof Error
          ? falha.message
          : 'Não foi possível sincronizar agora.',
        { tipo: 'erro', duracao: 6000 },
      )
    }
  } finally {
    sincronizando.value = false
    await atualizarPendentes()
  }
}

watch(
  () => atualizacao.value,
  () => atualizarPendentes(),
)

watch(
  () => [sessao.value?.token, online.value, contaInativa.value] as const,
  ([token, conectado, inativa]) => {
    if (token && conectado && !inativa) {
      sincronizar({ silencioso: true })
    }
  },
)

watch(
  () => [sessao.value?.token, online.value] as const,
  ([token, conectado]) => {
    if (token && conectado) {
      void prepararOffline()
    }
  },
)

function fecharMenu(devolverFoco = true): void {
  if (!menuAberto.value) {
    return
  }

  menuAberto.value = false

  if (devolverFoco) {
    avatarRef.value?.focus()
  }
}

async function alternarMenu(): Promise<void> {
  if (menuAberto.value) {
    fecharMenu()
    return
  }

  menuAberto.value = true
  await nextTick()
  menuRef.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
}

function abrirPerfil(): void {
  fecharMenu()

  if (tela.value === 'settings') {
    return
  }

  tela.value = 'settings'

  try {
    history.pushState({ frotaTela: 'settings' }, '')
  } catch {
    // Sem histórico disponível, o Voltar da tela continua funcionando.
  }
}

function voltarParaInicio(): void {
  if (typeof history !== 'undefined' && history.state?.frotaTela === 'settings') {
    history.back()
    return
  }

  tela.value = 'home'
}

const aoVoltarNoNavegador = (): void => {
  if (tela.value === 'settings') {
    tela.value = 'home'
  }
}

function escolherTema(modo: ModoTema): void {
  modoTema.value = modo
  definirModoTema(modo)
}

async function sairPeloMenu(): Promise<void> {
  fecharMenu()

  const confirmou = await sairDaConta({
    userId: sessao.value?.user.id ?? null,
    pendentes: pendentes.value,
    online: online.value,
  })

  if (confirmou) {
    sair()
  }
}

const fecharAoClicarFora = (evento: PointerEvent): void => {
  if (!menuAberto.value) {
    return
  }

  const alvo = evento.target as Node | null

  if (
    alvo &&
    (menuRef.value?.contains(alvo) || avatarRef.value?.contains(alvo))
  ) {
    return
  }

  fecharMenu()
}

const fecharComEscape = (evento: KeyboardEvent): void => {
  if (evento.key === 'Escape' && menuAberto.value) {
    evento.preventDefault()
    fecharMenu()
  }
}

onMounted(() => {
  setUnauthorizedHandler(async (erro) => {
    if (erro.accountInactive) {
      contaInativa.value = true

      return
    }

    await clearSession()
    setApiToken(null)
    sessao.value = null
    tela.value = 'home'
    menuAberto.value = false
    avisoLogin.value = 'Sua sessão expirou. Entre novamente.'
  })

  const ficouOnline = (): void => {
    online.value = true

    if (sessao.value) {
      void revalidarSessaoOnline()
    }
  }
  const ficouOffline = (): void => {
    online.value = false
  }
  const podeInstalar = (): void => {
    instalavel.value = Boolean(window.__installPrompt)
  }
  const instalou = (): void => {
    instalavel.value = false
    jaInstalado.value = true
  }
  const offlineReady = (): void => {
    marcarOfflinePronto(true)
  }

  window.addEventListener('online', ficouOnline)
  window.addEventListener('offline', ficouOffline)
  window.addEventListener('pwa-installable', podeInstalar)
  window.addEventListener('appinstalled', instalou)
  window.addEventListener('pwa-offline-ready', offlineReady)
  document.addEventListener('pointerdown', fecharAoClicarFora)
  document.addEventListener('keydown', fecharComEscape)
  window.addEventListener('popstate', aoVoltarNoNavegador)

  limparOuvintes.push(() => {
    window.removeEventListener('online', ficouOnline)
    window.removeEventListener('offline', ficouOffline)
    window.removeEventListener('pwa-installable', podeInstalar)
    window.removeEventListener('appinstalled', instalou)
    window.removeEventListener('pwa-offline-ready', offlineReady)
    document.removeEventListener('pointerdown', fecharAoClicarFora)
    document.removeEventListener('keydown', fecharComEscape)
    window.removeEventListener('popstate', aoVoltarNoNavegador)
  })

  limparOuvintes.push(
    startAutoSync({
      podeSincronizar: () =>
        !contaInativa.value &&
        Boolean(sessao.value?.user?.id && sessao.value.token),
      estaOnline: () => online.value,
      temPendencias: async () => {
        const userId = sessao.value?.user?.id

        return userId ? (await countPendingForUser(userId)) > 0 : false
      },
      sincronizar: () => sincronizar({ silencioso: true }),
    }),
  )

  limparOuvintes.push(
    observarPreferenciaSistema(() => {
      if (modoTema.value === 'sistema') {
        aplicarModoTema('sistema')
      }
    }),
  )

  instalavel.value = Boolean(window.__installPrompt)

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then(() => marcarOfflinePronto(false))
      .catch(() => {})
  }

  void getEquipmentsCachedAt()
    .then((data) => {
      equipamentosCacheEm.value = data
    })
    .catch(() => {})

  abrir()
})

onBeforeUnmount(() => {
  for (const remover of limparOuvintes) {
    remover()
  }
})

function entrar(novaSessao: Session): void {
  setApiToken(novaSessao.token)
  sessao.value = novaSessao
  contaInativa.value = false
  tela.value = 'home'
  menuAberto.value = false
  avisoLogin.value = null
  atualizacao.value += 1
}

function sair(): void {
  sessao.value = null
  tela.value = 'home'
  pendentes.value = 0
  menuAberto.value = false
}

function atualizarUsuario(usuario: User): void {
  if (sessao.value) {
    sessao.value = { ...sessao.value, user: usuario }
  }
}

function selecionarAba(aba: Exclude<Tela, 'settings'>): void {
  if (aba === 'history' && tela.value === 'history') {
    atualizacao.value += 1
    return
  }

  tela.value = aba
}

async function instalar(): Promise<void> {
  fecharMenu()

  const prompt = typeof window !== 'undefined' ? window.__installPrompt : null

  if (!prompt) {
    guiaInstalacao.value = true
    return
  }

  await prompt.prompt()
  await prompt.userChoice.catch(() => null)
  window.__installPrompt = null
  instalavel.value = false
}
</script>

<template>
  <main v-if="iniciando" class="tela-carregando">
    <MarcaOmr :tamanho="52" />
    <p>Carregando…</p>
  </main>

  <Login
    v-else-if="!sessao"
    :installable="mostrarInstalar"
    :install-label="
      instalavel ? 'Instalar aplicativo' : 'Como instalar aplicativo'
    "
    :online="online"
    :aviso="avisoLogin"
    @logged-in="entrar"
    @install="instalar()"
  />

  <div v-else class="app">
    <header class="topo">
      <MarcaOmr :tamanho="30" />

      <div class="topo-acoes">
        <span
          class="status-rede"
          :class="online ? 'online' : 'offline'"
          :title="online ? 'Conectado' : 'Sem conexão'"
        >
          <span class="status-ponto" aria-hidden="true">{{ online ? '●' : '○' }}</span>
          {{ online ? 'Online' : 'Offline' }}
        </span>

        <BotaoInstalar
          v-if="mostrarInstalar"
          :rotulo="
            instalavel ? 'Instalar aplicativo' : 'Como instalar aplicativo'
          "
          @click="instalar()"
        />

        <button
          ref="avatarRef"
          type="button"
          class="botao-avatar"
          :class="{ aberto: menuAberto }"
          aria-haspopup="menu"
          :aria-expanded="menuAberto"
          aria-controls="menu-perfil"
          aria-label="Abrir menu do operador"
          @click="alternarMenu()"
        >
          <Avatar :user="sessao.user" :size="38" />
        </button>

        <div
          v-if="menuAberto"
          id="menu-perfil"
          ref="menuRef"
          class="menu-perfil"
          role="menu"
          aria-label="Menu do operador"
        >
          <button
            type="button"
            class="menu-item"
            role="menuitem"
            @click="abrirPerfil"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="3.2" />
              <path d="M5 20c0-3.5 3.1-5.5 7-5.5s7 2 7 5.5" />
            </svg>
            <span>Perfil</span>
          </button>

          <div class="menu-separador" role="presentation"></div>

          <div class="menu-tema" role="group" aria-label="Tema">
            <button
              v-for="modo in MODOS_TEMA"
              :key="modo.id"
              type="button"
              class="menu-tema-opcao"
              :class="{ ativo: modoTema === modo.id }"
              :aria-pressed="modoTema === modo.id"
              :title="modo.rotulo"
              @click="escolherTema(modo.id)"
            >
              <svg
                v-if="modo.id === 'claro'"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
              <svg
                v-else-if="modo.id === 'escuro'"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.5 6.5 0 0 0 9.8 9.8Z" />
              </svg>
              <svg
                v-else
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="12" rx="2" />
                <path d="M8 20h8M12 16v4" />
              </svg>
              <span class="visualmente-oculto">{{ modo.rotulo }}</span>
            </button>
          </div>

          <div class="menu-separador" role="presentation"></div>

          <button
            v-if="mostrarInstalar"
            type="button"
            class="menu-item"
            role="menuitem"
            @click="instalar()"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="12" rx="2" />
              <path d="M8 20h8M12 16v4" />
              <path d="M12 7v5M9.8 9.8 12 12l2.2-2.2" />
            </svg>
            <span>Instalar aplicativo</span>
          </button>

          <button
            type="button"
            class="menu-item menu-sair"
            role="menuitem"
            @click="sairPeloMenu()"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
              <path d="M16 17l5-5-5-5" />
              <path d="M21 12H9" />
            </svg>
            <span>Sair</span>
          </button>
        </div>
      </div>
    </header>

    <main class="conteudo" :class="{ 'sem-barra': emAjustes }">
      <Settings
        v-if="emAjustes"
        :user="sessao.user"
        :pending-count="pendentes"
        :online="online"
        :syncing="sincronizando"
        :installable="mostrarInstalar"
        :offline-ready="offlinePronto"
        :equipments-cached-at="equipamentosCacheEm"
        @sync="sincronizar()"
        @install="instalar()"
        @user-updated="atualizarUsuario"
        @logged-out="sair"
        @back="voltarParaInicio"
      />

      <Dashboard
        v-if="tela === 'home'"
        :user="sessao.user"
        :online="online"
        :refresh-key="atualizacao"
        :syncing="sincronizando"
        @go-new="tela = 'new'"
        @pending-change="pendentes = $event"
        @sync="sincronizar()"
      />

      <NewRecord
        v-if="tela === 'new'"
        :user="sessao.user"
        :online="online"
        @saved="sincronizar({ silencioso: true })"
        @go-home="tela = 'home'"
      />

      <History
        v-if="tela === 'history'"
        :user="sessao.user"
        :online="online"
        :refresh-key="atualizacao"
        :syncing="sincronizando"
        @sync="sincronizar()"
      />
    </main>

    <nav v-if="!emAjustes" class="barra-abas" aria-label="Navegação principal">
      <button
        v-for="aba in ABAS"
        :key="aba.id"
        type="button"
        class="aba"
        :class="{ ativa: tela === aba.id }"
        :aria-current="tela === aba.id ? 'page' : undefined"
        @click="selecionarAba(aba.id)"
      >
        <span class="aba-icone" aria-hidden="true">{{ aba.icone }}</span>
        <span>{{ aba.rotulo }}</span>
      </button>
    </nav>
  </div>

  <InstallGuide
    v-if="guiaInstalacao"
    :ambiente="ambiente"
    :url="urlAtual"
    @close="guiaInstalacao = false"
  />

  <Toast />

  <ContaInativaModal v-if="contaInativa" @close="confirmarContaInativa" />
</template>
