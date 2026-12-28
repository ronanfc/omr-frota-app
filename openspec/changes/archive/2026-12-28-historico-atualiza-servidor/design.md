## Context

Ver `proposal.md — Why`. Hoje `History.vue` é montado com `v-if` ao trocar de
aba e já chama `carregar()` no `watch` imediato; `carregar` busca
`listMyRecords(50)`, reconcilia com IndexedDB e lista todos os registros locais
do usuário. O Dashboard segue o mesmo padrão com 5 registros e já tem botão
Atualizar, spinner, `rotuloAtualizacao` e `Atualizado em HH:mm`.

A API do site (`GET /api/v1/records` com `mine=1`) já aceita `page` e `per_page`
(máximo 50), ordena por `recorded_on desc, recorded_at desc, id desc` e devolve
a coleção paginada do Laravel (`data`, `links`, `meta` com `current_page`,
`last_page`, `per_page` e `total`). O app hoje descarta `links`/`meta`.

`reconcileServerRecords` (`src/queue.ts`) só atualiza registro local quando o
servidor o devolve encerrado, e mesmo assim só quando os campos de encerramento
ou o horímetro de abertura diferem; registro aberto e mudanças em situação,
local, observações ou equipamento nunca são aplicados. Também retorna cedo
quando a lista do servidor vem vazia.

## Goals / Non-Goals

**Goals:**
- Atualizar o Histórico ao acessar a aba, re-toque na aba ativa, retomada do
  app/foco, após sincronização e por botão Atualizar, mantendo a lista local
  visível durante a busca.
- Paginar em 20 com Carregar mais, revalidando as páginas já carregadas nas
  atualizações que não são de entrada na aba.
- Fazer o servidor vencer para registros sincronizados, preservando pendências
  locais, blobs de foto e dados só do aparelho, com poda limitada à janela.
- Estados claros de carregando, falha/offline, horário de atualização e ações
  desabilitadas offline.

**Non-Goals:**
- Mudar o contrato da API do site ou o Dashboard (continua com 5 registros).
- Filtrar, buscar ou usar rolagem infinita no Histórico.
- Persistir entre sessões quais páginas já foram carregadas.
- Editar, reabrir ou excluir registros no app.

## Decisions

### 1. Listagem paginada na API do app

Em `src/api.ts`, expor `listMyRecordsPage({ page, perPage })` retornando
`{ items, page, lastPage, total }`, lendo `data` e `meta` da resposta e usando
`/records?mine=1&per_page=20&page=N`. `listMyRecords(perPage = 5)` continua
existindo para o Dashboard e delega para a página 1 (devolvendo só `items`).
Sem `meta` (fallback defensivo), considerar última página quando
`items.length < perPage`; com `meta`, usar `last_page`/`total`.

O Histórico usa `REGISTROS_POR_PAGINA = 20`; o Dashboard mantém 5.

### 2. Janela carregada e modo local

Extrair helpers puros em `src/history.ts` (testáveis sem montar componente):
- montar a lista exibida a partir dos registros locais do usuário, filtrando
  pelos `client_uuid` da janela do servidor e mantendo sempre os pendentes;
- decidir se há mais páginas (`paginasCarregadas < ultimaPagina`);
- rótulos/formatação do horário de atualização e mensagens de estado, se
  necessário.

Estado da tela:
- `paginasCarregadas` (começa em 1 ao entrar na aba);
- `janelaUuids` dos registros do servidor das páginas 1..N (substituída a cada
  revalidação bem-sucedida da janela);
- `mostrandoLocal` quando não há resposta válida do servidor (offline ou falha):
  a lista passa a mostrar **todos** os registros locais do usuário e
  `Carregar mais` fica oculto/desabilitado;
- `carregando` (busca da página inicial/janela), `carregandoMais` (próxima
  página), `erro`, `atualizadoEm`.

Ao **entrar na aba** (montagem): carregar o local e exibi-lo enquanto a busca
acontece; buscar a página 1 e, com sucesso, reconciliação da página e lista =
janela (20) + pendentes. **Re-toque na aba ativa, foco/visibilidade, retomada
online, pós-sincronização e Atualizar manual** revalidam as páginas
1..`paginasCarregadas` (em sequência ou paralelo com deduplicação) e mantêm a
quantidade carregada; `Carregar mais` busca a próxima página e a acrescenta.
Falha em qualquer busca ativa `mostrandoLocal`, preserva `paginasCarregadas`
para a próxima tentativa e exibe aviso + Tentar de novo.

Alternativa descartada: sempre resetar para 20 em qualquer atualização. O
operador perderia os registros já carregados ao voltar do segundo plano; a
decisão foi manter a janela e revalidá-la, resetando só na entrada da aba.

### 3. Gatilhos de atualização

- **Montagem da aba**: `History` já remonta por `v-if`; o `watch` imediato faz a
  carga inicial.
- **Re-toque na aba ativa**: no `App.vue`, clicar na aba História já selecionada
  incrementa `atualizacao` (o `refreshKey` passado hoje ao componente) em vez de
  não fazer nada. Trocar de aba continua mudando `tela` e remontando.
- **Foco/visibilidade**: `History` registra ouvintes de `visibilitychange`
  (quando visível) e `focus` da janela enquanto estiver montado, removendo-os em
  `onBeforeUnmount`. O `focus` e o `visibilitychange` podem disparar juntos; um
  guarda de execução em andamento coalesce os disparos e evita consultas
  duplicadas.
- **Pós-sincronização**: o `watch` de `refreshKey` revalida a janela atual (já
  existente no componente).
- **Online**: ao voltar a conexão, revalida a janela (se não havia nada
  carregado, página 1); ao ficar offline, passa para `mostrandoLocal` e
  desabilita Atualizar/Carregar mais sem falar com o servidor.
- **Manual**: botão Atualizar chama a mesma revalidação da janela; não chama
  `sincronizar`/envio de fila.

### 4. Reconciliação: servidor vence para sincronizados

Em `reconcileServerRecords`, manter a assinatura e acrescentar opção
`{ ultimaPagina?: boolean }`; recebe a união das páginas da janela (não só a
última página).

Para cada registro do servidor:
- Sem cópia local: espelhar com `ensureLocalRecord` (como hoje).
- Cópia local de outro usuário: ignorar.
- Criação local pendente (`sync_status !== 'synced'`) ou encerramento local
  pendente (`closed_on && close_sync_status !== 'synced'`): não sobrescrever;
  preservar dados locais, blobs e estado de pendência.
- Registro sincronizado sem pendência: montar o local a partir do registro do
  servidor (todos os campos exibidos, inclusive em registro aberto e mudanças
  fora do encerramento) e sobrescrever no IndexedDB sempre, preservando
  `user_id` local, `photo_blob`, `hour_meter_photo_blob`,
  `closing_hour_meter_photo_blob`, `equipment_snapshot`, `equipment_cache_at`,
  `created_at` local e os campos de controle (`sync_status: 'synced'`,
  `close_sync_status: servidor.closed_on ? 'synced' : 'none'`, erros limpos,
  `server_id`, `synced_at`/`closed_synced_at`). Gravar sempre elimina a
  comparação `igual` que hoje ignora mudanças de situação/local/observações.

Alternativa descartada: continuar comparando campo a campo para evitar o
`put`. São dezenas de registros pequenos por atualização; a gravação direta é
mais simples, cobre todos os campos e não deixa atualização passar despercebida.

**Resposta de criação e encerramento fora da listagem:** `POST /records` e
`POST /records/{id}/close` devolvem o registro dentro de `data`. `createRecord`
e `closeRecord` em `src/api.ts` desembrulham `data` (com fallback para resposta
sem envelope) antes de devolver o registro; assim `markCreated`/`markClosed`
grava o `server_id` na hora. Sem isso, quando o servidor responde com um
registro que não aparece na listagem (por exemplo, excluído no painel), o
reconcile o encontra sincronizado e sem `server_id` e o devolve para a fila,
repetindo o envio indefinidamente.

Poda depois de reconciliar a janela:
- Candidato a poda: local sincronizado sem pendência de criação ou encerramento
  ausente da janela do servidor.
- Faixa consultada: se `ultimaPagina` (ou a última página carregada é a última
  do servidor), a faixa é a conta inteira e todos os candidatos ausentes são
  removidos; caso contrário, só são removidos os candidatos mais recentes ou
  iguais ao registro mais antigo da janela, comparando na mesma ordem do
  servidor (`recorded_on`, `recorded_at`, `server_id`/id e, como desempate,
  `created_at`).
- Candidato sem `server_id`: volta para a fila como pendente (regra atual).
  Com `server_id`: `db.delete`.
- Primeira página vazia com `ultimaPagina`: remove todos os sincronizados sem
  pendência do usuário; pendentes permanecem. Deixa de existir o retorno cedo
  para lista vazia.

### 5. Tela e interações

- Cabeçalho: `Histórico` à esquerda; à direita, botão **Atualizar**
  (`link-botao botao-atualizar`, spinner, `aria-busy`, rótulo
  `Atualizar`/`Atualizando…`, desabilitado se offline ou carregando) e
  **Exportar CSV**. Reaproveita classes já existentes no Dashboard
  (`botao-atualizar`, `spinner`, `aviso`, `aviso-erro`).
- Abaixo do cabeçalho: `Atualizado em HH:mm` quando houver atualização
  bem-sucedida na sessão; aviso de falha/offline com **Tentar de novo** (no
  modo offline, mensagem de sem conexão; em falha com conexão, “Não foi possível
  atualizar. Mostrando os registros do aparelho.”). A lista local continua
  visível durante todo o processo.
- **Carregar mais** ao fim da lista quando online, não está em modo local e
  `paginasCarregadas < ultimaPagina`; fica com spinner/desabilitado durante a
  busca. Falha mantém a lista e permite tentar de novo.
- **Exportar CSV** passa a ler `listRecordsForUser(userId)` no clique, para
  exportar todos os registros locais do usuário independentemente da página
  carregada; fica desabilitado se não houver registro local.
- O botão Atualizar e o Carregar mais não disparam sincronização de fila; os
  botões Sincronizar/Tentar novamente existentes continuam com o mesmo papel.

### 6. Testes

Sem `@vue/test-utils`, cobrir em funções puras e módulos:
- `api.test.ts`: montagem da URL com `mine=1&per_page=20&page=N`, leitura de
  `data` e `meta` (`last_page`/`total`) e fallback sem `meta`; Dashboard
  continua chamando `per_page=5`; desembrulho de `data` em `createRecord` e
  `closeRecord`.
- `queue.test.ts`: reconciliação sobrescreve registro aberto e campos fora do
  encerramento; preserva criação pendente, encerramento pendente e blobs;
  remove sincronizado apagado dentro da janela e mantém o mais antigo fora da
  janela; `ultimaPagina` poda a conta inteira; página vazia remove
  sincronizados e mantém pendentes; espelho de registro só do servidor.
- `history.test.ts`: composição da lista (janela + pendentes, deduplicação,
  todos os locais no modo offline), decisão de mostrar Carregar mais e
  formatação do horário.
- A montagem da tela, ouvintes de foco/visibilidade, spinner e botões ficam
  para verificação manual/typecheck.

## Riscos e trade-offs

- **Paginação por offset com registros novos entre páginas** → a página 2 pode
  repetir um item (deduplicado por `client_uuid` na reconciliação) ou pular um
  até a próxima atualização; aceito para manter o contrato atual. Cursor
  pagination exigiria mudança na API do site.
- **Revalidar N páginas a cada foco/Atualizar** → N requisições de 20 em 20;
  com N pequeno é aceitável. Resetar para 20 seria uma requisição só, mas
  perderia a lista carregada e o posicionamento do operador.
- **Modo local mostrando mais de 20** → fora do servidor o limite não ajuda e
  todos os locais ficam disponíveis; Carregar mais fica oculto/desabilitado
  nesse modo para não misturar origens.
- **Poda na fronteira da janela** → empates de `recorded_on`/`recorded_at` são
  resolvidos pela ordem do servidor (`id` descendente); a poda só ocorre na
  faixa contígua de páginas 1..N e `ultimaPagina` libera a conta inteira.
  Erro de ordenação poderia remover ou manter um registro indevidamente;
  cenário coberto por testes unitários.
- **Sobrescrever local sempre com o servidor** → se algum dado local
  sincronizado não existir no servidor (fotos em blob, snapshot de
  equipamento, cache), ele é preservado explicitamente na mesclagem; qualquer
  campo novo futuro precisa entrar nessa lista de preservação.
- **Disparos sobrepostos** (foco + visibilidade + pós-sync) → guarda de busca
  em andamento evita requisições duplicadas; um disparo durante a busca é
  descartado porque a busca em curso já trará dados frescos.
- **`Carregar mais` durante uma revalidação** → as ações de busca compartilham
  o guarda; Carregar mais fica desabilitado enquanto há atualização em curso.
- **Dashboard herda a poda com lista vazia** → a remoção de cópias
  sincronizadas quando o servidor está vazio muda o comportamento também no
  Dashboard, o que é coerente com “servidor vence”; registros pendentes nunca
  são removidos.
- **CSV com todos os locais difere da lista paginada** → decisão explícita para
  não reduzir a exportação aos 20 visíveis; o botão exporta o histórico do
  aparelho.

## Migration Plan

Sem migração de dados no IndexedDB e sem mudança no site/API. Implantar apenas
o PWA atualizado; rollback é reverter o build do PWA, mantendo os registros
locais já reconciliados. Registros antigos no formato atual continuam válidos.

## Open Questions

Nenhuma. Textos exatos de aviso e o nome do módulo puro podem ser ajustados na
implementação sem mudar o contrato ou as tarefas.
