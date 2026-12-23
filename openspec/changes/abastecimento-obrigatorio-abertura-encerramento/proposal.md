## Why

Hoje o campo “Abastecimento (litros)” é opcional no formulário de abertura e o
encerramento não pergunta nada, então o administrador não sabe de forma
explícita se o equipamento necessita de abastecimento na abertura nem no
encerramento. O operador precisa responder obrigatoriamente Sim ou Não nos dois
momentos antes de o registro ser criado ou encerrado, informando os litros
opcionalmente quando a resposta for Sim.

## What Changes

- Remover o campo de abastecimento do formulário de abertura e movê-lo para um
  modal obrigatório exibido depois do clique em “Abrir registro”; o registro só
  é criado depois da confirmação da resposta.
- Exibir o mesmo modal obrigatório depois do clique em “Encerrar registro”; o
  encerramento só é gravado depois da confirmação da resposta.
- Perguntar “Necessita de abastecimento?” com botões grandes Sim e Não, campo
  “Abastecimento (litros)” opcional exibido somente quando a resposta for Sim,
  botão Confirmar habilitado apenas com uma resposta escolhida e botão Cancelar
  que volta para a tela de registro ou de encerramento sem salvar. O modal não
  fecha por X, clique fora ou Escape.
- Guardar duas respostas independentes no registro: `needs_refueling` e
  `fuel_liters` na abertura; `closing_needs_refueling` e
  `closing_fuel_liters` no encerramento. Litros são opcionais; quando a resposta
  é Não, o campo de litros não é enviado.
- Persistir respostas e litros no IndexedDB da fila offline e enviá-los nos três
  caminhos de sincronização: criação aberta, criação já encerrada
  (`lifecycle=closed`) e encerramento de registro existente.
- Exibir as respostas e os litros no modal de detalhes e na exportação CSV.
- Passar a depender de contrato novo na API do site, definido na change irmã
  `../omr-site/openspec/changes/campos-abastecimento-registros`.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: lançamento, encerramento, fila offline, sincronização, detalhes
  e exportação CSV passam a exigir e preservar a pergunta de abastecimento na
  abertura e no encerramento.

## Impact

- Afetados `src/components/` (novo modal reutilizável, `CloseRecord.vue`,
  `RecordDetail.vue`), `src/screens/NewRecord.vue`, `src/newRecord.ts`,
  `src/types.ts`, `src/queue.ts`, `src/api.ts`, `src/sync.ts`, `src/csv.ts`,
  testes unitários correspondentes e `README.md`.
- Sem novas dependências: Vue 3.5.47, TypeScript 5.9.3, Vite 8.4.2 e Vitest
  5.1.2 já são as versões reais do `frota-app`; o modal reutiliza as classes de
  modal e o padrão `<Teleport to="body">` existentes.
- Depende da mudança de contrato no site: campos novos aceitos e devolvidos
  pela API e exibidos/obrigatórios no painel administrativo.

## Fora de escopo

- Notificar algum contato quando a resposta for Sim; isso fica para uma change
  futura.
- Alterar o painel administrativo ou a API do site; essa parte está na change
  irmã do store `../omr-site`.
- Editar ou reabrir registros no aplicativo, relatórios gerenciais, filtros de
  abastecimento e notificações push.
- Exigir o preenchimento dos litros quando a resposta for Sim: os litros
  continuam opcionais.
