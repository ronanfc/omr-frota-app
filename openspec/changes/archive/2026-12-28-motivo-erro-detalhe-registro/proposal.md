## Why

Quando o envio de um registro falha, o modal de detalhes mostrava o motivo
dentro da seção Envio, longe do identificador do registro. O operador precisa
ver logo abaixo de “ID do registro” qual foi o motivo do erro de envio, em
texto pequeno, para identificar e repassar o problema com facilidade.

## What Changes

- Exibir em `<small>`, em vermelho, o motivo do erro de envio de abertura
  (`last_error`) e/ou de encerramento (`close_last_error`) logo abaixo de
  “ID do registro” no modal de detalhes.
- Considerar apenas erros ativos (`sync_status === 'error'` ou
  `close_sync_status === 'error'`); textos antigos de tentativas já resolvidas
  não aparecem.
- Manter a seção **Envio** apenas com o estado geral da sincronização
  (“Falha no envio da abertura/encerramento”, pendências etc.), sem repetir a
  mensagem do erro.
- Vale para o modal aberto tanto pelo Dashboard quanto pelo Histórico, que
  compartilham o mesmo componente.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: ganha o requisito **Motivo do erro de envio no detalhe**, que
  exibe o motivo do erro de envio abaixo do ID do registro em texto pequeno e
  deixa a seção Envio só com o estado geral.

## Impact

- Afetado `src/components/RecordDetail.vue` (componente compartilhado por
  Dashboard e Histórico); estilos scoped no próprio componente.
- Sem novas dependências: Vue 3.5.47, TypeScript 5.9.3 e Vitest 5.1.2 já são
  as versões reais do `frota-app`.
- Sem mudança de contrato com a API do site; os campos `last_error` e
  `close_last_error` já existem nos registros locais (`QueuedRecord`).

## Fora de escopo

- Alterar as mensagens de erro retornadas pela API.
- Editar, reenviar ou excluir o registro pelo modal de detalhes.
- Exibir log técnico, stack trace ou código HTTP do erro.
- Alterar as demais seções ou o layout do modal de detalhes.
