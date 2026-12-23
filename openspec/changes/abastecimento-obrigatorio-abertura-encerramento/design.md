## Context

Ver `proposal.md — Why`. Hoje o formulário de abertura (`NewRecord.vue`) tem um
campo opcional `fuel_liters`, o encerramento (`CloseRecord.vue`) não pergunta
nada sobre abastecimento e o envio ao servidor é multipart. O registro é salvo
primeiro no IndexedDB (`queue.ts`) e enviado depois por `sync.ts`, inclusive no
caminho de criação já encerrada (`lifecycle=closed`).

A change irmã `../omr-site/openspec/changes/campos-abastecimento-registros`
define o contrato: `needs_refueling` e `fuel_liters` na abertura;
`closing_needs_refueling` e `closing_fuel_liters` no encerramento. A API exige
as respostas booleanas e aceita litros opcionais.

## Goals / Non-Goals

**Goals:**
- Exibir um modal obrigatório e destacado depois de clicar em “Abrir registro”
  e depois de clicar em “Encerrar registro”.
- Impedir a criação/encerramento antes da confirmação Sim/Não, mantendo Cancelar
  como saída explícita que volta ao formulário sem salvar.
- Preservar respostas e litros offline, no IndexedDB e nos três caminhos de
  sincronização, sem descartar o booleano `false`.
- Exibir as respostas e os litros no detalhe do registro e no CSV.

**Non-Goals:**
- Implementar a notificação a contato (change futura).
- Alterar o painel ou a API do site (change irmã).
- Criar validação de filtros/relatórios ou editar registros encerrados.
- Mudar o fluxo de OCR, fotos ou horímetro.

## Decisions

### 1. Modal reutilizável e teleportado

Criar `src/components/PerguntaAbastecimentoModal.vue`, renderizado com
`<Teleport to="body">`, recebendo o contexto (`abertura` ou `encerramento`) e
emitindo `confirmar({ needsRefueling, fuelLiters })` e `cancelar`. O estado
interno guarda a resposta (`true`/`false`/`null`), os litros em texto e limpa os
litros ao trocar para “Não”.

O modal reutiliza `modal-fundo`/`modal-caixa` com uma variante de z-index acima
do modal de encerramento (`CloseRecord` também usa `Teleport` com z-index 100),
botões grandes Sim/Não, campo de litros condicional, Confirmar desabilitado sem
resposta e Cancelar. Não oferece X, não fecha por clique no fundo nem por
Escape. O foco inicial vai para a pergunta e o layout respeita safe-area,
rolagem interna e telas pequenas, no mesmo padrão dos modais já corrigidos.

Alternativa descartada: colocar a pergunta inline no formulário ou usar
`window.confirm`. O requisito pede destaque e bloqueio; o modal existente do
encerramento já é uma camada teleportada, e um segundo modal no topo evita
mudar o layout dos formulários.

### 2. Abertura: validar antes, perguntar depois, salvar só na confirmação

Remover `fuel_liters` de `Formulario`/`estadoInicial` em `NewRecord.vue`. A
validação hoje está em `montarAbertura` (`src/newRecord.ts`). Extrair uma
validação pura (ou parâmetro de validação) para que `enviar()` confira os campos
e a foto do visor antes de abrir o modal; se inválido, mostra os erros atuais e
não pergunta nada.

Ao clicar em “Abrir registro” com dados válidos, abre o modal sem comprimir a
foto do equipamento nem enfileirar o registro. Em `confirmar`, monta o
`RecordInput` com `needs_refueling` e `fuel_liters` (número ou nulo), comprime a
foto do equipamento, enfileira e segue o fluxo atual de toast/reset. Em
`cancelar`, fecha apenas o modal e mantém o formulário e as fotos como estavam.

Alternativa descartada: perguntar só depois de gravar e atualizar o registro
depois. Exigiria edição de registro na fila/servidor e contrariaria “criar
somente depois de responder”.

### 3. Encerramento: segundo passo dentro do fluxo atual

Em `CloseRecord.vue`, `confirmar()` continua validando foto e horímetro. Com os
dados válidos, em vez de chamar `closeQueuedRecord` imediatamente, abre o modal
de abastecimento por cima do modal de encerramento. Em `confirmar`, grava o
encerramento com `closing_needs_refueling` e `closing_fuel_liters` e emite
`closed`; em `cancelar`, fecha só a pergunta e mantém o modal de encerramento
com foto/valor preenchidos. O botão X e o Cancelar do modal de encerramento
ficam atrás da camada bloqueante.

### 4. Tipos, fila e contrato multipart

`RecordInput` ganha `needs_refueling: boolean` e mantém `fuel_liters?: number |
null`; `CloseRecordInput` ganha `closing_needs_refueling: boolean` e
`closing_fuel_liters?: number | null`; `OperationRecord`/`QueuedRecord` leem os
quatro campos (`closing_*` nulos enquanto aberto). `enqueueRecord` e
`closeQueuedRecord` já espalham os dados recebidos, então guardam os campos no
IndexedDB sem mudança estrutural no banco local.

Em `api.ts`, `createRecord` envia `needs_refueling`/`fuel_liters` na abertura e,
quando `closed_on` existe, também `closing_needs_refueling`/
`closing_fuel_liters`; `closeRecord` envia os dois do encerramento. Como o
FormData não deve enviar `true`/`false` como texto para a regra `boolean` do
Laravel, os booleanos são anexados explicitamente como `1`/`0`, garantindo que
`false` vire `0` e nunca seja omitido. Litros vazios viram `null` e não são
anexados.

Alternativa descartada: anexar `String(false)` (`"false"`) com o helper atual.
A regra `boolean` do Laravel não aceita `"true"`/`"false"` como texto de forma
segura; usar `1`/`0` é o formato seguro e testável.

### 5. Detalhes e CSV

`RecordDetail.vue` mostra, na seção Abertura, “Necessita de abastecimento:
Sim/Não” e “Abastecimento: X L” ou “Não informado” quando nulo; na seção
Encerramento, o mesmo par com os campos `closing_*`. `csv.ts` ganha colunas
separadas para resposta e litros de abertura e de encerramento, com “Sim”/
“Não” e litros vazios quando nulos.

### 6. Testes

Sem `@vue/test-utils`, a lógica testável fica em funções puras: montagem/
validação da abertura (`newRecord.test.ts`), codificação multipart (`api.test.ts`),
fila/sync (`sync.test.ts`), CSV (`csv.test.ts`) e formatação de rótulos se
necessário. O modal em si e o bloqueio visual ficam para a verificação manual
no aparelho, como nas mudanças anteriores de modal.

## Risks / Trade-offs

- **Cancelar dentro de modal “obrigatório”** → o modal não fecha por X, fundo
  ou Escape, mas Cancelar é uma saída explícita sem salvar; alternativa de
  forçar Sim/Não para sempre descartada porque o operador pediu Cancelar.
- **Dois modais empilhados no encerramento** → overlay do encerramento tem
  z-index 100 e o novo modal usa variante de z-index maior, ambos via Teleport;
  sem isso o segundo modal poderia ficar atrás ou cortado no celular.
- **Booleano `false` sumindo no multipart** → anexar `1`/`0` explicitamente e
  testar os dois valores; o helper atual não pode pular `false` como se fosse
  vazio.
- **Respostas antigas na fila local sem os campos** → não há registros em
  produção segundo a decisão; em aparelhos de desenvolvimento, registros
  pendentes antigos falhariam na validação nova. Limpar a fila local de teste ou
  refazer o lançamento; não inventar resposta padrão.
- **Publicação fora de ordem** → o app novo depende da API nova aceitar os
  campos; publicar o site primeiro e depois o PWA. Rollback do PWA mantém os
  campos no servidor.
- **Foto comprimida antes de cancelar** → validar e perguntar antes de comprimir
  a foto do equipamento; a foto do visor já é preparada na seleção, então o
  custo ao cancelar é o mesmo do fluxo atual.
- **Litros opcionais** → não exigir valor quando Sim; campo oculto quando Não e
  limpo para não enviar resíduo de troca de resposta.

## Migration Plan

Sem migração de dados no IndexedDB. Ordem de implantação: 1) aplicar a change
`campos-abastecimento-registros` no site (migração, validação, painel e API);
2) publicar o PWA atualizado. Rollback: reverter o PWA para a versão anterior e
manter os campos no servidor; registros já criados continuam legíveis no painel.

## Open Questions

Nenhuma. O texto exato dos botões/labels e o nome do componente podem ser
ajustados na implementação sem alterar o contrato ou as tarefas.
