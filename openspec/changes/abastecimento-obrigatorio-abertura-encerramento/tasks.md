# Tasks

## 1. Contrato, fila e envio à API

- [x] 1.1 Estender `OperationRecord`, `RecordInput`, `CloseRecordInput` e `QueuedRecord` com `needs_refueling`, `fuel_liters`, `closing_needs_refueling` e `closing_fuel_liters`; garantir que `enqueueRecord`, `closeQueuedRecord` e a reconciliação em `queue.ts` preservem esses campos, inclusive `false`, sem sobrescrever encerramento local pendente. Adicionar/ajustar testes em `src/queue.test.ts`. Verificação: `docker compose exec -T pwa npm test -- queue` e `docker compose exec -T pwa npm run typecheck` passam.
- [x] 1.2 Atualizar `src/api.ts` para enviar `needs_refueling`/`fuel_liters` na criação aberta, as duas respostas e litros na criação já encerrada (`lifecycle=closed`) e `closing_needs_refueling`/`closing_fuel_liters` no encerramento, codificando booleanos como `1`/`0` e omitindo litros vazios. Adicionar testes em `src/api.test.ts` para Sim/Não (`true`/`false`), litros presentes/ausentes e os três caminhos. Verificação: `docker compose exec -T pwa npm test -- api` passa.
- [x] 1.3 Atualizar `src/sync.test.ts` com casos de criação aberta, criação já encerrada e encerramento levando as respostas e litros, incluindo resposta `false` preservada na fila e no envio; ajustar fixtures de sync afetadas. Verificação: `docker compose exec -T pwa npm test -- sync queue api` passa.

## 2. Modal e fluxos de abertura e encerramento

- [x] 2.1 Criar `src/components/PerguntaAbastecimentoModal.vue` com `<Teleport to="body">`, camada acima do modal de encerramento, safe-area e rolagem, pergunta “Necessita de abastecimento?” com botões grandes Sim/Não, campo “Abastecimento (litros)” opcional visível só quando Sim e limpo ao trocar para Não, Confirmar desabilitado sem resposta e Cancelar, sem X, clique fora ou Escape. Verificação: `docker compose exec -T pwa npm run typecheck` e `docker compose exec -T pwa npm run build` passam e o componente contém os rótulos e estados exigidos.
- [x] 2.2 Atualizar `src/screens/NewRecord.vue` e `src/newRecord.ts`: remover o campo de abastecimento do formulário, validar os dados antes de abrir o modal, abrir a pergunta após clique válido em “Abrir registro”, montar o payload só na confirmação e, no cancelamento, voltar ao formulário preservando dados e fotos sem criar registro. Adicionar/ajustar testes em `src/newRecord.test.ts` cobrindo obrigatoriedade da resposta, Sim/Não, litros opcionais e nulos. Verificação: `docker compose exec -T pwa npm test -- newRecord` passa.
- [x] 2.3 Atualizar `src/components/CloseRecord.vue` e o fluxo de `CloseRecordInput`/`closeQueuedRecord`: abrir o modal após validação de foto e horímetro, gravar o encerramento com resposta e litros somente na confirmação e, no cancelamento, fechar só a pergunta preservando o formulário de encerramento. Verificação: `docker compose exec -T pwa npm test -- queue` e `docker compose exec -T pwa npm run typecheck` passam.
- [x] 2.4 Atualizar `README.md` com o modal obrigatório de abastecimento na abertura e no encerramento, o cancelar sem salvar, os litros opcionais, as duas respostas independentes e a ordem de publicação (site antes do PWA). Verificação: `grep -n "Necessita de abastecimento\|abastecimento" README.md` encontra a orientação documentada.

## 3. Detalhes e exportação CSV

- [x] 3.1 Atualizar `src/components/RecordDetail.vue` para exibir, na Abertura e no Encerramento, “Necessita de abastecimento: Sim/Não” e “Abastecimento” com litros ou “Não informado” quando nulo, mantendo o modal somente leitura e os demais campos. Verificação: `docker compose exec -T pwa npm run typecheck` e `docker compose exec -T pwa npm run build` passam.
- [x] 3.2 Atualizar `src/csv.ts` e `src/csv.test.ts` para incluir colunas de resposta (Sim/Não) e litros de abertura e encerramento, com litros vazios quando nulos e `false` exportado como “Não”. Verificação: `docker compose exec -T pwa npm test -- csv` passa.
- [x] 3.3 Atualizar testes de dashboard/histórico/detalhe que usam registros de exemplo para o novo contrato de campos de abastecimento, sem quebrar a exibição dos estados existentes. Verificação: `docker compose exec -T pwa npm test -- dashboard` e `docker compose exec -T pwa npm run typecheck` passam.

## 4. Verificação automatizada e build

- [x] 4.1 Rodar a suíte completa e a checagem de tipos: `docker compose exec -T pwa npm test` e `docker compose exec -T pwa npm run typecheck`. Verificação: todos os testes e o typecheck terminam sem erro.
- [x] 4.2 Rodar o build do PWA e conferir o artefato: `docker compose exec -T pwa npm run build` e `docker compose exec -T pwa npm run check:dist`. Verificação: build e checagem terminam sem erro em `frota-app/dist/`.

## 5. Verificação manual no aparelho

- [ ] 5.1 Testar a abertura: clicar em “Abrir registro” com dados válidos, confirmar que o modal aparece antes de criar, que não fecha por X/clique fora/Escape, que Confirmar só habilita após Sim/Não, que Sim mostra litros opcionais, que Não os oculta e que Cancelar volta ao formulário sem criar registro.
- [ ] 5.2 Testar o encerramento: clicar em “Encerrar registro” com dados válidos, confirmar que o modal aparece acima do modal de encerramento, que Cancelar retorna sem encerrar, que Confirmar grava a resposta e os litros opcionais e que o registro só encerra depois da resposta.
- [ ] 5.3 Testar sincronização e compatibilidade: criar aberto com Sim+litros, encerrar com Não de forma independente, criar e encerrar offline antes do primeiro sync e conferir no detalhe/CSV e no painel do site que as respostas e litros chegaram, inclusive “Não”.
- [ ] 5.4 Conferir no celular o destaque visual, os botões grandes, safe-area, rolagem, foco e bloqueio de interação do modal na abertura e no encerramento.

## Workflow follow-up

- Publicar primeiro a change `campos-abastecimento-registros` no site e depois este PWA.
- Arquivar a change depois de concluir as tarefas e a revisão do projeto.
