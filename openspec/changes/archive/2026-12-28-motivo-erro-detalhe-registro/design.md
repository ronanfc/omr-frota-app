## Context

`RecordDetail.vue` é usado tanto pelo Dashboard quanto pelo Histórico e recebe
`RecordDetailData`, que aceita campos de `QueuedRecord` como `sync_status`,
`close_sync_status`, `last_error` e `close_last_error`. Antes, a seção **Envio**
exibia o estado geral e repetia as mensagens de erro em `.item-erro`. O modal
fecha com o rodapé e tem uma linha de auditoria no final com “ID do registro”.

## Goals / Non-Goals

**Goals:**
- Mostrar o motivo do erro de envio logo abaixo do ID do registro, em `<small>`
  e na cor de erro do tema.
- Exibir apenas erros ativos de abertura e encerramento, sem duplicar o texto
  na seção Envio.

**Non-Goals:**
- Alterar o contrato da API ou os textos de erro gerados pelo servidor.
- Adicionar ações de edição/reenvio/exclusão no modal.
- Mudar o layout das outras seções do modal.

## Decisions

### 1. Computed com os motivos ativos

Em `RecordDetail.vue`, criar `motivosErroEnvio` como computed que devolve uma
lista: adiciona `last_error` quando `sync_status === 'error'` e
`close_last_error` quando `close_sync_status === 'error'`. A checagem do status
evita mostrar texto antigo de uma tentativa anterior que já foi resolvida.

Cada motivo é renderizado em um `<p class="detalhe-erro-envio"><small>…</small></p>`
logo depois de `<p class="dica detalhe-auditoria">ID do registro: …</p>`.
A ordem é abertura e depois encerramento.

Alternativa descartada: mostrar qualquer `last_error` presente sem checar o
status. Campos podem ficar preenchidos em estados intermediários; o status é a
fonte de verdade do erro ativo.

### 2. Seção Envio só com o estado geral

A seção **Envio** continua existindo quando `syncInfo` não é nulo, mas passa a
mostrar apenas `syncInfo` (“Falha no envio da abertura”, “Falha no envio do
encerramento”, pendências ou “Enviado ao servidor”). As linhas de erro saem
dessa seção para não repetir a mensagem no mesmo modal.

### 3. Estilo

O parágrafo usa `color: var(--erro-texto)`, `overflow-wrap: anywhere` e margem
superior pequena; o `<small>` usa `font-size: 0.78rem`. Assim o motivo fica
legível nos temas claro e escuro e quebra corretamente textos longos.

### 4. Testes

O projeto não tem `@vue/test-utils`; a lógica dos motivos é simples e fica
coberta pela checagem de tipos (`vue-tsc`), pela suíte existente e pela
verificação visual no modal. O template também é conferido pela presença da
classe `detalhe-erro-envio` e pelo posicionamento após a linha do ID.

## Riscos e trade-offs

- **Salvar e reabrir o modal sem propagar o erro atualizado** → o modal recebe
  o registro local no momento do clique; o operador fecha e abre de novo para
  ver o estado atual. O comportamento já era assim para os outros campos.
- **Mensagem longa de erro** → `overflow-wrap: anywhere` e `<small>` mantêm o
  modal rolável sem estourar a largura.
- **Dois erros simultâneos** → a lista mostra uma linha para cada, na ordem
  abertura/encerramento; não há tentativa de combinar textos.
- **Registros vindos do servidor sem campos locais** → o modal só mostra motivo
  quando há status local de erro; um registro só do servidor não tem erro local
  e não exibe a linha.
- **Alternativa descartada: manter o motivo apenas na seção Envio** → o
  operador pediu o motivo junto do ID do registro; a seção Envio fica com o
  resumo do estado.

## Migration Plan

Sem migração de dados ou de banco. Apenas o componente do PWA muda; publicar o
build atualizado. Rollback é reverter o componente.

## Open Questions

Nenhuma.
