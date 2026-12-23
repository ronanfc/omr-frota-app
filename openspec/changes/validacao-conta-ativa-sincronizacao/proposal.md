## Why

Se um operador for desativado ou removido enquanto ainda tem o aplicativo
aberto, ao criar um registro ou sincronizar a fila a API recusa a requisição
com 401, mas o app hoje apenas volta para o login com uma mensagem genérica
de sessão expirada. O operador não entende que sua conta não está mais ativa,
e o erro fica misturado com falhas de rede ou sessão expirada.

## What Changes

- Validar a existência e a situação ativa do usuário autenticado nas
  operações de criação de registro e sincronização da fila (abertura,
  encerramento e atualização de equipamentos), aproveitando a verificação já
  feita pela API em todas as rotas autenticadas.
- Quando a API recusar a conta por estar desativada ou removida (401/403 de
  conta inativa ou não autenticada durante essas operações), tratar como
  erro de conta: interromper a rodada, manter os registros pendentes no
  aparelho e sinalizar o motivo específico em vez de tratar como falha
  genérica de rede.
- Exibir um modal bloqueante em qualquer tela do app com a mensagem de que
  o usuário não está mais ativo, orientando a procurar o administrador; ao
  fechar o modal, encerrar a sessão local e voltar ao login sem apagar a
  fila de registros pendentes.
- Não alterar o contrato da API: o site já recusa tokens de contas
  desativadas com 401 e mensagem `Conta desativada. Procure o administrador.`,
  e tokens de usuários removidos com 401 `Não autenticado.`. Esta mudança
  apenas passa a reconhecer e apresentar esse erro corretamente no PWA.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: login/sessão e sincronização passam a tratar conta inativa ou
  removida como erro explícito, com modal informativo e preservação da fila
  pendente.

## Impact

- Afetados `src/api.ts` (identificação do erro de conta), `src/sync.ts`
  (resultado/parada da rodada), `src/App.vue` (modal global e encerramento
  da sessão após confirmação) e possivelmente um novo componente de modal.
- Sem mudança de contrato, endpoints ou banco no site; a validação no
  servidor já existe via middleware `fleet.active` e `auth:sanctum`.
- Sem novas dependências: Vue 3.5.47, TypeScript 5.9.3, Vite 8.4.2 e Vitest
  5.1.2 já presentes no `frota-app`; Node 22 no container `pwa`.
- Requer testes automatizados para classificação de 401/403 e para a fila
  preservada, além de validação manual no aparelho.

## Fora de escopo

- Alterar o formato das respostas de erro da API do site ou criar endpoint
  novo de validação de usuário.
- Excluir registros pendentes ou fazer logout automático sem confirmação do
  operador.
- Alterar o fluxo de login offline, credenciais salvas ou sincronização
  automática já existente.
- Notificações push ou aviso fora do aplicativo.
