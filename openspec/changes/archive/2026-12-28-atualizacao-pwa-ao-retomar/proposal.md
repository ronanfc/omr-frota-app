## Why

O PWA usa service worker com `registerType: 'autoUpdate'`, mas só registra o
service worker ao abrir. Um aplicativo instalado que fica aberto em segundo
plano não navega nem consulta o `sw.js` de novo, então continua rodando a
versão antiga depois de um deploy até ser fechado por completo. É preciso
verificar atualizações também ao retomar o app, ao receber foco, ao recuperar a
conexão e periodicamente.

## What Changes

- Criar `src/updateCheck.ts` com `iniciarVerificacaoAtualizacao`, que chama
  `registration.update()` ao voltar visível (`visibilitychange`), ao receber
  foco, ao recuperar conexão (`online`) e em um temporizador de 30 minutos,
  respeitando intervalo mínimo de 60 segundos entre consultas, evitando
  consultas sobrepostas e ignorando falhas até o próximo gatilho.
- Ligar a verificação no `src/main.ts` pelo callback `onRegisteredSW` do
  `registerSW`, guardando o registro do service worker e limpando a verificação
  anterior se ela for recriada.
- Manter `registerType: 'autoUpdate'` no `vite.config.ts`: quando o novo service
  worker é encontrado e ativado (`skipWaiting`/`clientsClaim`), o Workbox
  recarrega a página com o build novo.
- Documentar no `README.md` que o app verifica atualização ao retomar/foco,
  ao voltar a conexão e a cada 30 minutos, e que um app instalado antigo pode
  precisar ser fechado e reaberto uma vez após o deploy.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: ganha o requisito **Atualização do aplicativo instalado**, que
  verifica nova versão do service worker ao retomar o app, receber foco,
  recuperar conexão e periodicamente, e aplica o novo build quando ativado.

## Impact

- Novos `src/updateCheck.ts` e `src/updateCheck.test.ts`; alterados
  `src/main.ts` e `README.md`.
- Sem novas dependências: Vue 3.5.47, TypeScript 5.9.3, Vite 8.4.2,
  vite-plugin-pwa 2.0.0 e Vitest 5.1.2 já são as versões reais do `frota-app`;
  `workbox-window` já é usado pelo virtual module do `registerSW`.
- Sem mudança de contrato com a API do site nem alteração do service worker
  gerado além do que o `autoUpdate` já produz.

## Fora de escopo

- Trocar o `autoUpdate` por um aviso “Nova versão disponível” com confirmação
  manual do operador.
- Adicionar botão manual “Atualizar aplicativo” nas configurações.
- Alterar o cache, cabeçalhos ou deploy do servidor (HostGator/LiteSpeed).
- Notificações push ou versionamento visível na interface.
