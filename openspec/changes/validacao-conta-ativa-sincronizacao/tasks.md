## 1. Classificação do erro de conta no cliente HTTP

- [x] 1.1 Adicionar a `ApiError` uma marcação de conta inativa/removida (`accountInactive`) preenchida quando a API responder 401 com `Conta desativada...` ou 401/403 de autenticação de frota (`Não autenticado.`) nas operações de registro/sync. Verificação: testes unitários em `src/api.test.ts` cobrindo conta desativada, usuário removido/não autenticado, 422 e erro de rede passam.
- [x] 1.2 Atualizar `setUnauthorizedHandler` para receber o `ApiError` e distinguir conta inativa do fluxo genérico de sessão expirada, sem limpar a fila pendente. Verificação: `docker compose exec -T pwa npm run typecheck` e testes de `api.test.ts` passam.
- [x] 1.3 Documentar no `README.md` que respostas 401 de conta inativa/removida geram o modal de usuário não ativo e preservam a fila. Verificação: `grep -n "não está mais ativo\|conta inativa" README.md` encontra a orientação documentada.

## 2. Sincronização com conta inativa

- [x] 2.1 Estender `SyncResult` com `accountInactive?: boolean` e fazer `syncPending` interromper a rodada ao encontrar erro de conta em `loadEquipments`, `createRecord` ou `closeRecord`, mantendo os registros como `pending` (sem incrementar `attempts` nem gravar erro genérico) e retornando `accountInactive: true`. Verificação: `docker compose exec -T pwa npm test -- sync` passa com casos de conta desativada e usuário removido.
- [x] 2.2 Garantir que erros de rede, 422, 5xx e 429 continuam com o tratamento atual (`error`/`last_error`) e não marcam `accountInactive`. Verificação: testes existentes e novos em `src/sync.test.ts` passam.
- [x] 2.3 Impedir novas rodadas automáticas com a sessão de conta inativa enquanto o modal não for confirmado, mantendo o lock `emExecucao` liberado ao final e permitindo envio apenas após novo login válido. Verificação: teste de `syncPending`/`autoSync` ou `App.vue` confirma ausência de reenvio automático com token inativo e `npm run typecheck` passa.

## 3. Modal global de usuário não ativo

- [x] 3.1 Criar `src/components/ContaInativaModal.vue` com `<Teleport to="body">`, mensagem “Usuário não está mais ativo. Procure o administrador.”, botão de confirmação e layout responsivo/safe-area usando as classes de modal existentes. Verificação: `docker compose exec -T pwa npm run typecheck` e `npm run build` passam.
- [x] 3.2 Integrar o estado global `contaInativa` no `App.vue`, acionado pelo handler de 401 e pelo resultado `accountInactive` de `sincronizar`, exibindo o modal sobre qualquer tela (inclusive login) e bloqueando novas tentativas. Verificação: `docker compose exec -T pwa npm run typecheck` passa e o fluxo de teste de sync inativo aciona o modal.
- [x] 3.3 Ao fechar o modal, limpar sessão/credenciais/token, voltar ao login com a mensagem de conta inativa e preservar os registros pendentes no IndexedDB. Verificação: teste automatizado confirma fila preservada após limpeza de sessão e `npm run typecheck` passa.
- [x] 3.4 Atualizar `README.md` com o comportamento do modal e da preservação da fila. Verificação: trecho documentado confere com `ContaInativaModal.vue` e o fluxo do `App.vue`.

## 4. Verificação automatizada e build

- [x] 4.1 Rodar a suíte completa e a checagem de tipos: `docker compose exec -T pwa npm test` e `docker compose exec -T pwa npm run typecheck`. Verificação: todos os testes e o typecheck terminam sem erro.
- [x] 4.2 Rodar o build do PWA e conferir o artefato: `docker compose exec -T pwa npm run build` e `docker compose exec -T pwa npm run check:dist`. Verificação: build e checagem terminam sem erro em `frota-app/dist/`.

## 5. Verificação manual no aparelho

- [ ] 5.1 Com um operador ativo, criar um registro e sincronizar normalmente; confirmar que o modal de conta inativa não aparece. Verificação: registro sincroniza como antes.
- [ ] 5.2 Desativar o operador no painel enquanto o app está aberto, criar um registro offline e reconectar; confirmar que o modal “Usuário não está mais ativo” aparece, a rodada para e o registro permanece pendente. Verificação: fila preservada e modal visível sem precisar tocar em Sincronizar.
- [ ] 5.3 Remover o operador e repetir o sync; confirmar o mesmo modal, o retorno ao login ao fechar e que um novo operador ativo não envia a fila do operador removido. Verificação: fila antiga continua no aparelho e não é enviada com o token do novo operador.

## Workflow follow-up

- Arquivar a change depois de concluir as tarefas e a revisão do projeto.
