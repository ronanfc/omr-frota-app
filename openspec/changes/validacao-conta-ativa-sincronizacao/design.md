## Context

Ver `proposal.md — Why`. A API do site já protege todas as rotas autenticadas
com `auth:sanctum` e `fleet.active`:

- conta desativada: `401` com `{ "message": "Conta desativada. Procure o administrador." }`;
- usuário removido ou token revogado: `401` com `{ "message": "Não autenticado." }`.

O `App.vue` registra um handler global de 401 (`setUnauthorizedHandler`) que
limpa a sessão e volta ao login com aviso genérico de sessão expirada. O
`syncPending` interrompe a rodada em 401 e mantém os registros pendentes, mas
não distingue conta inativa de falha comum; além disso, o handler global já
desmonta a tela antes de qualquer modal ser exibido.

## Goals / Non-Goals

**Goals:**
- Distinguir erro de conta inativa/removida de erros de rede, 5xx e validação
  durante criação e sincronização.
- Exibir um modal global claro com “Usuário não está mais ativo” e preservar a
  fila local até a confirmação.
- Parar a rodada de sincronização e evitar reenvios automáticos com token de
  conta inativa.
- Manter o comportamento atual para sessão expirada comum e demais erros.

**Non-Goals:**
- Mudar endpoints, payloads ou banco da API do site (a validação já existe).
- Apagar registros pendentes do operador inativo.
- Alterar o login offline ou as regras de credenciais salvas.
- Criar notificações fora do app.

## Decisions

### 1. Reutilizar a validação existente da API, sem novo contrato

Não criar endpoint de status de usuário. As chamadas de criação
(`createRecord`), encerramento (`closeRecord`) e sincronização
(`loadEquipments`, `/me`) já passam pelo middleware `fleet.active` e por
`auth:sanctum`, que respondem 401 quando o usuário está inativo ou não existe.
A mudança no app apenas classifica essa resposta e reage a ela.

Alternativa descartada: adicionar um endpoint `/me/status` ou alterar o código
de status para 403. Exigiria mudança irmã no store do site e mais uma
requisição por rodada, sem necessidade: o 401 já carrega a mensagem que
distingue conta desativada de não autenticado.

### 2. Classificar o erro no cliente HTTP

Em `src/api.ts`, `ApiError` ganha uma propriedade/método que identifica erro
de conta (`accountInactive`/`contaInativa`) quando a resposta é 401/403 da
API de frota por:

- mensagem contendo `Conta desativada`; ou
- 401 `Não autenticado.` durante criação/close/sync, que representa token de
  usuário removido ou sessão invalidada.

O `setUnauthorizedHandler` passa a receber o `ApiError` para que o `App.vue`
decida entre o fluxo atual de sessão expirada e o novo modal de conta inativa.
Erros de rede, 5xx, 422 e 429 continuam propagando normalmente e não ativam o
modal.

Alternativa descartada: comparar apenas strings nos componentes de tela.
Centralizar em `ApiError` evita depender do texto em vários lugares e fica
testável em `api.test.ts`.

### 3. Resultado explícito em `syncPending`

`SyncResult` ganha um campo opcional `accountInactive?: boolean` (ou
`contaInativa`). Ao encontrar erro de conta durante `loadEquipments`,
`createRecord` ou `closeRecord`, `syncPending`:

- interrompe a rodada imediatamente;
- não marca o registro como `error` nem incrementa `attempts` (continua
  `pending`, como já acontece em 401);
- retorna `accountInactive: true` para o `App.vue`/chamador saber que o motivo
  foi a conta.

O lock `emExecucao` é liberado normalmente. Os chamadores automáticos e o
botão manual passam a consultar o resultado para acionar o modal; uma nova
tentativa só ocorre após novo login válido.

Alternativa descartada: lançar uma exceção específica de conta inativa. O
sync hoje devolve `SyncResult` e trata falhas por registro; manter o contrato
com um campo booleano é menos invasivo e preserva os testes existentes.

### 4. Modal global e encerramento da sessão

Criar `src/components/ContaInativaModal.vue` (ou equivalente) renderizado no
`App.vue` via `<Teleport to="body">`, usando as classes de modal existentes
(`modal-fundo`, `modal-caixa`), com título “Usuário não está mais ativo” e
texto orientando a procurar o administrador. O estado `contaInativa` no
`App.vue` é global, então o modal aparece sobre dashboard, histórico, novo
registro, ajustes ou login.

Ao confirmar/fechar:

1. limpar sessão e credenciais locais (`clearSession`, `limparCredenciais`);
2. remover o token da API (`setApiToken(null)`);
3. manter a fila no IndexedDB intacta;
4. voltar ao login com a mensagem de conta inativa.

O modal usa o mesmo padrão de safe-area/scroll dos demais modais para não ser
cortado no celular.

Alternativa descartada: redirecionar imediatamente para o login dentro de
`api.ts`. Isso impede mostrar o modal sobre a tela atual e perde o contexto do
erro; além disso, o operador pode nem perceber que a conta foi desativada.

### 5. Testes sem novas dependências

Usar Vitest 5.1.2 e os padrões existentes (`fake-indexeddb`, `vi.stubGlobal`).
Cobrir `ApiError.contaInativa` em `api.test.ts`, preservação da fila e retorno
`accountInactive` em `sync.test.ts`. A verificação visual do modal e do fluxo
no aparelho fica em tarefa manual, como nas mudanças anteriores. Nenhuma
dependência nova é adicionada; a stack continua Vue 3.5.47, TypeScript 5.9.3,
Vite 8.4.2 e Node 22.

## Risks / Trade-offs

- **Tratar todo 401 de sync/create como conta inativa** → um token revogado
  por outro motivo também mostra o modal de usuário não ativo; é preferível a
  voltar ao login silenciosamente durante o envio, e a fila continua
  preservada. Alternativa descartada: distinguir apenas pela mensagem
  `Conta desativada`, que deixaria usuários removidos sem o modal.
- **Dependência do texto da mensagem da API** → os textos são contrato
  observável testado no site (`FleetAuthTest`); o cliente centraliza a
  classificação em `ApiError` para facilitar ajuste futuro.
- **Usuário reativado depois** → como a fila permanece no IndexedDB por
  `user_id`, ao entrar novamente com a conta reativada os pendentes continuam
  disponíveis; nenhum registro é perdido.
- **Modal sobre o login** → se a sessão for limpa antes da confirmação, o
  modal fica sobre a tela de login; a decisão é manter o modal no topo do
  `App.vue` e só concluir a transição visual ao fechar, evitando que o
  operador perca o aviso.
- **Múltiplas rodadas automáticas** → `syncPending` já serializa por
  `emExecucao`; após `accountInactive`, o `App.vue` deve impedir novos
  disparos até novo login para não repetir 401.
- **Sem teste de componente Vue** → a suíte atual roda em ambiente Node sem
  `@vue/test-utils`; o modal é validado por typecheck/build e teste manual no
  aparelho, mantendo o escopo sem nova dependência.

## Migration Plan

Sem migração de dados. Basta atualizar o PWA; registros pendentes existentes
permanecem no IndexedDB. Rollback é reverter o componente/modal e a
classificação de erro, mantendo o comportamento anterior de limpar sessão no
401.

## Open Questions

Nenhuma decisão pendente que altere o escopo ou as tarefas. O texto do modal
fica centralizado em constante para facilitar ajuste de copy.
