## 1. Orquestrador de sincronização automática

- [x] 1.1 Criar `src/autoSync.ts` com `startAutoSync` recebendo callbacks `podeSincronizar`, `temPendencias` e `sincronizar`, registrando `online`, `visibilitychange` (visível), `focus` e temporizador de 30 s, com retorno de limpeza dos ouvintes e do temporizador. Verificação: `docker compose exec -T pwa npm run typecheck` passa.
- [x] 1.2 Garantir que o disparo por `online` não exija `temPendencias` síncrono nem aguarde revalidação, e que foco/visibilidade/timer só sincronizem quando houver pendências e sessão apta; ignorar gatilhos quando o app estiver offline. Verificação: testes unitários de `src/autoSync.test.ts` cobrindo cada gatilho e o cenário sem token.
- [x] 1.3 Adicionar testes de concorrência/idempotência no orquestrador garantindo que múltiplos gatilhos simultâneos não iniciem rodadas duplicadas e que a limpeza remove ouvintes e timer. Verificação: `docker compose exec -T pwa npm test -- autoSync` passa.
- [x] 1.4 Remover o `startAutoSync` morto de `src/sync.ts` e manter `syncPending` como única implementação de envio/serialização. Verificação: `grep -R "startAutoSync" src` aponta apenas para o novo módulo e seus testes.

## 2. Integração no aplicativo

- [x] 2.1 No `App.vue`, desacoplar o observador de sincronização de `revalidando`: disparar `sincronizar({ silencioso: true })` quando houver token e conexão, inclusive quando o token chegar após login/revalidação online de sessão aberta offline. Verificação: `docker compose exec -T pwa npm run typecheck` passa e o fluxo de teste de sessão offline sem token inicia o envio após obter o token.
- [x] 2.2 Registrar o orquestrador no `onMounted` do `App.vue` usando o estado real de sessão, `navigator`/`online`, contagem de pendências e `sincronizar`, e limpar os listeners/timer no `onBeforeUnmount`. Verificação: `docker compose exec -T pwa npm run typecheck` passa.
- [x] 2.3 Ajustar `sincronizar` para que a rodada automática atualize contador/dashboard/histórico e mostre toast discreto somente quando houver envios, mantendo erros visíveis na fila e preservando os toasts atuais do botão manual. Verificação: `docker compose exec -T pwa npm test -- sync` e `npm run typecheck` passam.
- [x] 2.4 Atualizar o `README.md` para registrar o novo módulo `autoSync.ts` e o comportamento de sincronização automática ao voltar a conexão/retomar o app. Verificação: trecho do README confere com os arquivos criados e `grep -n "autoSync.ts" README.md` retorna a linha documentada.

## 3. Verificação automatizada e build

- [x] 3.1 Cobrir em `src/autoSync.test.ts` os cenários da spec: reconexão sem clique, evento `online` perdido com retomada por foco/visibilidade, retry após falha, sessão sem token até obter token e ausência de envio offline. Verificação: `docker compose exec -T pwa npm test -- autoSync` passa com todos os cenários.
- [x] 3.2 Rodar a suíte completa e a checagem de tipos: `docker compose exec -T pwa npm test` e `docker compose exec -T pwa npm run typecheck`. Verificação: todos os testes e o typecheck terminam sem erro.
- [x] 3.3 Rodar o build do PWA e conferir o artefato: `docker compose exec -T pwa npm run build` e `docker compose exec -T pwa npm run check:dist`. Verificação: build e checagem terminam sem erro em `frota-app/dist/`.

## 4. Verificação manual no aparelho

- [ ] 4.1 No aparelho/PWA instalado, cadastrar um registro offline, ativar a conexão e confirmar que o registro é enviado automaticamente sem tocar em Sincronizar, com contador/dashboard/histórico atualizados. Verificação: registro sai de pendente e aparece sincronizado.
- [ ] 4.2 Repetir o cenário deixando o app em segundo plano enquanto a conexão volta e depois retomando o app; confirmar que o envio automático ocorre por retomada/timer. Verificação: fila zerada sem ação manual.
- [ ] 4.3 Simular falha de rede no momento da reconexão e depois restabelecer a internet; confirmar que o app tenta novamente sozinho, mantém o erro visível enquanto falha e sincroniza quando a rede volta. Verificação: nenhum registro duplicado e fila zerada ao final.

## Workflow follow-up

- Arquivar a change depois de concluir as tarefas e a revisão do projeto.
