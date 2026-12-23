## Context

Ver `proposal.md — Why`. Hoje o `App.vue` concentra a sessão, o estado
`online` e o botão manual de sincronizar. Existe um observador que dispara
`syncPending` quando `[token, online, revalidando]` muda, mas ele só executa
com `revalidando = false`; a revalidação de senha/token pode demorar até o
timeout das requisições. Além disso, `src/sync.ts` exporta `startAutoSync`,
mas ninguém o registra, e não há gatilho de retomada do app nem nova tentativa
automática depois de uma falha de rede. `syncPending` já serializa execuções
com `emExecucao` e já usa `client_uuid`/`close_client_uuid` para idempotência.

## Goals / Non-Goals

**Goals:**
- Enviar pendências automaticamente quando a conexão volta, sem depender do
  botão manual nem do fim da revalidação de sessão.
- Recuperar o envio quando o PWA perde o evento `online` (retomada de
  visibilidade/foco) ou quando uma tentativa falha com a rede ainda ativa.
- Manter uma única rodada de sincronização mesmo com vários gatilhos.
- Manter contador, dashboard, histórico e aviso discreto coerentes.

**Non-Goals:**
- Background Sync API ou execução com o app fechado.
- Mudar endpoints, payloads, autenticação ou o formato da fila no IndexedDB.
- Introduzir nova biblioteca ou mudar a stack do app.

## Decisions

### 1. Orquestrador de gatilhos separado e testável

Criar `src/autoSync.ts` com uma função que registra os gatilhos e recebe
callbacks do app (`podeSincronizar`, `temPendencias`, `sincronizar`). O
`App.vue` passa o estado da sessão/fila e a função de sincronização; os
detalhes de evento ficam isolados e testáveis em ambiente Node com `window`/
`document` simulados.

Gatilhos:
- `online`: dispara imediatamente se houver sessão com token; não espera
  revalidação.
- `visibilitychange` (visível) e `focus`: consulta se há pendências e dispara.
- Temporizador periódico (30 s) enquanto o app estiver online: consulta se há
  pendências e dispara; `syncPending` ignora rodada vazia rapidamente e seu
  `emExecucao` evita concorrência.
- Limpeza de todos os ouvintes e do temporizador no unmount.

Alternativa descartada: continuar com o `watch` de `[token, online,
revalidando]` no `App.vue`. Ele acopla o envio à revalidação e não cobre perda
de evento nem falha de rede. Outra alternativa, usar apenas
`startAutoSync` existente em `sync.ts`, também é insuficiente porque ele não
tem retomada de visibilidade, retry nem atualização da UI.

### 2. Sincronização desacoplada da revalidação

No `App.vue`, o observador que dispara a sincronização passa a depender de
`[token, online]` (e não de `revalidando`). `ficouOnline` atualiza
`online = true` e inicia a revalidação em paralelo; se já houver token, a fila
começa a subir imediatamente. Se a sessão foi aberta offline sem token, o
observador dispara quando o login/revalidação online definir o token. Um 401
continua interrompendo a rodada e o handler existente encerra a sessão.

Alternativa descartada: aguardar a revalidação para preservar a ordem
“revalidar antes de enviar”. O custo é atraso de até 30 s por requisição e a
sensação de que só o botão funciona; o envio com token existente já é
protegido pelo tratamento de 401.

### 3. Resultado discreto sem poluir a tela

A sincronização automática continua marcada como silenciosa para não exibir
erro a cada retry, mas quando envia pelo menos um registro mostra um toast
discreto de sucesso/informação; falhas permanecem visíveis na fila, no
histórico e no contador. A sincronização manual mantém os toast e mensagens
atuais. Após qualquer rodada, `atualizacao` é incrementado para o dashboard e
o histórico recarregarem.

### 4. Remover o caminho morto de `sync.ts`

Remover `startAutoSync` de `src/sync.ts` (não é usado por ninguém) e manter a
orquestração no novo módulo, evitando dois mecanismos de listener `online`
com comportamentos diferentes. `syncPending` permanece a única implementação
do envio e da serialização por `emExecucao`.

### 5. Testes sem novas dependências

Usar Vitest 5.1.2 já instalado, com `vi.useFakeTimers()` e stubs de
`window`/`document` (mesmo padrão de `theme.test.ts`), para testar o
orquestrador. Não há nova dependência; a decisão de manter a suíte em Node
segue a configuração atual de `vite.config.ts` (`environment: 'node'`).

## Risks / Trade-offs

- **Retry periódico consumir rede/bateria** → intervalo de 30 s só roda com
  app online e só chama `syncPending` quando `temPendencias()` retorna true;
  `emExecucao` evita rodadas sobrepostas. Alternativa descartada: retry a cada
  segundo, agressivo demais para rede móvel.
- **Envio durante revalidação usar token que será invalidado** → a rodada é
  interrompida em 401 e o handler de sessão existente limpa a sessão; os
  registros permanecem pendentes e serão enviados após novo login.
- **Eventos duplicados (`online`, foco e timer ao mesmo tempo)** →
  `syncPending` já compartilha a promessa em `emExecucao`; nenhum registro é
  duplicado por causa de `client_uuid`/`close_client_uuid`. Alternativa
  descartada: um lock próprio no orquestrador, que duplicaria a regra já
  existente.
- **Toast a cada reconexão** → só mostrar toast automático quando
  `sent > 0`; falhas silenciosas ficam registradas na fila e nos erros.
- **Algum ambiente não entregar `navigator.onLine` correto** → os gatilhos de
  foco/visibilidade e o temporizador dependem do estado online informado pelo
  app; quando o navegador reporta offline, o retry não chama a API.
- **Cobertura de UI do `App.vue`** → o orquestrador é testado isoladamente;
  a integração visual (dashboard/histórico/toast) continua verificada no
  fluxo manual em aparelho, como nas mudanças anteriores.

## Migration Plan

Não há migração de dados nem alteração no formato da fila. A mudança é
compatível com os registros pendentes já existentes no IndexedDB; ao atualizar
o service worker, o app passa a usar os novos gatilhos automaticamente. Rollback
consiste em remover o registro do orquestrador e restaurar o observador
anterior, sem impacto nos dados locais.

## Open Questions

Nenhuma pendente que altere comportamento ou tarefas; o intervalo de 30 s
fica configurável na função do orquestrador para ajuste futuro.
