## Context

O `vite.config.ts` usa `VitePWA` com `registerType: 'autoUpdate'`; o service
worker gerado chama `self.skipWaiting()` e `clientsClaim()`, e o
`virtual:pwa-register` registra o `Workbox` com `immediate: true`. Pelo
comportamento do `workbox-window` em modo auto, quando um service worker novo
ativa (`activated` com `isUpdate`), a página é recarregada.

O problema é a descoberta da versão nova: o `registerSW` registra o service
worker uma única vez na abertura e não chama `registration.update()` depois.
Um PWA instalado que fica em segundo plano não navega, então o navegador não
volta a consultar o `sw.js`; o app fica na versão antiga.

## Goals / Non-Goals

**Goals:**
- Consultar `registration.update()` ao voltar visível, ao receber foco, ao
  recuperar conexão e periodicamente enquanto o app está aberto.
- Evitar consultas duplicadas (gatilhos juntos ou em andamento) e limitar a
  frequência com um intervalo mínimo.
- Manter a verificação limpa e reutilizável quando o registro é renovado.

**Non-Goals:**
- Trocar o modo `autoUpdate` por confirmação manual do operador.
- Adicionar interface de versão ou botão manual de atualização.
- Mudar o `sw.js`, os cabeçalhos de cache ou o deploy.

## Decisions

### 1. Helper puro e testável para os gatilhos

Criar `src/updateCheck.ts` com `iniciarVerificacaoAtualizacao({ registro,
intervaloMs?, throttleMs?, janela?, documento? })` retornando uma função de
limpeza. Padrões: intervalo de 30 minutos e intervalo mínimo (throttle) de 60
segundos. A função:

- registra ouvintes de `visibilitychange` (somente quando `visibilityState ===
  'visible'`), `focus` e `online` na janela/documento;
- configura um `setInterval` com `intervaloMs`;
- usa um guarda `emAndamento` para coalescer consultas simultâneas;
- guarda o timestamp da última consulta para respeitar o intervalo mínimo;
- captura qualquer rejeição de `registro.update()` para não afetar o app.

Receber janela, documento e registro como parâmetros permite testar com fake
timers e alvos falsos, sem `@vue/test-utils` e sem navegador.

Alternativa descartada: chamar `registration.update()` direto em `main.ts` sem
módulo separado. Ficaria difícil testar concorrência, throttle e limpeza, e o
`main.ts` não é importável nos testes por causa do `virtual:pwa-register`.

### 2. Ligação pelo `onRegisteredSW`

Em `src/main.ts`, o callback `onRegisteredSW(_swUrl, registration)` chama
`iniciarVerificacaoAtualizacao({ registro: registration })` quando existe
registro, guardando a função de limpeza anterior. O `registerSW` continua com
`immediate: true` e `onOfflineReady` inalterado.

O `registration.update()` dispara o evento `updatefound` no registro que o
`Workbox` já observa; o SW novo instala, chama `skipWaiting()`, assume os
clientes e o Workbox recarrega a página com o build novo. Não é necessário
mexer no `vite.config.ts` nem no service worker.

Alternativa descartada: trocar para `registerType: 'prompt'` com toast “Nova
versão disponível”. Evita recarregar durante um formulário, mas muda o fluxo
existente de `autoUpdate` e exige decisão de produto/UI; fica para uma change
futura se o operador preferir.

### 3. Intervalos e limpeza

- `intervaloMs` padrão: `30 * 60_000` (30 minutos).
- `throttleMs` padrão: `60_000` (1 minuto), para que foco e visibilidade
  disparados juntos não consultem duas vezes e para não repetir em cada troca
  de app.
- A função de limpeza remove os três ouvintes e limpa o temporizador.

### 4. Documentação e testes

- `src/updateCheck.test.ts` cobre: gatilhos (visível, foco, online, intervalo);
  `visibilitychange` escondido ignorado; throttle; consulta em andamento sem
  duplicar; falha de rede ignorada com nova tentativa; limpeza de ouvintes e
  timer.
- `README.md` registra a verificação de atualização e o cuidado de fechar e
  reabrir o app instalado uma vez após o deploy de uma versão anterior a esta
  mudança.

## Riscos e trade-offs

- **Recarregar no meio de um formulário** → o `autoUpdate` já recarrega quando
  ativa um SW novo; com a verificação ao retomar, isso pode acontecer com o app
  aberto. O operador só perde campos não salvos, que já é o risco aceito do
  `autoUpdate`. Alternativa (prompt manual) foi descartada por mudar o fluxo
  atual; pode ser proposta depois se necessário.
- **App instalado antigo não recebe a correção sozinho** → o build antigo não
  tem os gatilhos novos. É necessário fechá-lo por completo e reabri-lo uma vez
  depois de publicar o build com esta mudança; a partir daí, as próximas
  versões são detectadas ao retomar/foco/online ou em até 30 minutos.
- **Cache do `sw.js` no servidor/CDN** → os cabeçalhos já pedem `no-cache` para
  `sw.js` e `index.html`; se um proxy/CDN cachear, a detecção atrasa. Não é
  alterado nesta change.
- **Muitos gatilhos em sequência** → o throttle de 60 s e o guarda de execução
  limitam as consultas; o custo é uma requisição condicional leve ao `sw.js`.
- **Consulta em andamento durante limpeza** → a promise em curso pode terminar
  depois da limpeza; o callback não altera estado além do próprio guarda local,
  que é descartado com a função encerrada.
- **Ambiente sem `window`/`document`** → os alvos são opcionais e nulos por
  padrão fora do navegador, e a função retorna uma limpeza segura.

## Migration Plan

Sem migração de dados. Publicar o novo build do PWA. Usuários com o app
instalado aberto em segundo plano precisam fechá-lo e reabri-lo uma vez para
receber esta versão; depois disso, as próximas atualizações são detectadas
automaticamente. Rollback é reverter `main.ts` e remover `updateCheck.ts`.

## Open Questions

Nenhuma.
