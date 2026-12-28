## Why

O Histórico só busca os registros do servidor quando a aba é remontada, não
oferece atualização manual e engole falhas de rede sem avisar, então o operador
pode ficar olhando dados velhos achando que estão atuais. Além disso, a
reconciliação atual ignora mudanças do servidor em registros abertos e em campos
que não são de encerramento, e a consulta traz até 50 registros de uma vez, sem
paginação visível. O Histórico precisa refletir sempre a conta do servidor
quando acessado, avisar quando não conseguir atualizar e manter os dados do
aparelho como reserva.

## What Changes

- Atualizar o Histórico automaticamente ao acessar a aba, ao tocar de novo na
  aba já ativa, ao voltar do segundo plano/foco e depois de uma sincronização,
  mantendo visível a lista local enquanto busca a versão do servidor.
- Adicionar o botão manual **Atualizar** ao lado de **Exportar CSV**, com
  spinner e rótulo `Atualizar`/`Atualizando…`; offline o botão fica desabilitado.
  Uma atualização manual busca o servidor e reconcilia, sem enviar pendências
  (o envio continua nas ações de Sincronizar existentes).
- Exibir spinner durante a busca e, em falha, avisar que não foi possível
  atualizar e que estão sendo mostrados os registros do aparelho, com opção
  **Tentar de novo**; a lista local permanece utilizável.
- Exibir **Atualizado em HH:mm** com o horário da última atualização bem-sucedida.
- Paginar o Histórico em **20 registros por vez**, com botão **Carregar mais**
  buscando os próximos 20 do servidor; pendentes locais não contam no limite e
  continuam aparecendo no topo. Com a lista carregada e o app voltando do
  segundo plano, manter os registros já carregados e revalidar as páginas
  carregadas, sem voltar para 20.
- Offline ou em falha de atualização, mostrar todos os registros locais do
  usuário no aparelho (podem passar de 20), com **Carregar mais** desabilitado.
- Reconciliar com o servidor vencendo para registros sincronizados (o app só
  cria e encerra registros), preservando criação e encerramento locais ainda
  pendentes e os dados que só existem no aparelho (blobs de foto). Atualizações
  do servidor em registros abertos e em qualquer campo do registro passam a
  refletir no aparelho. A remoção local por registro apagado no servidor fica
  limitada à janela de registros consultada.
- Ler o registro devolvido em `data` nas respostas de criação e encerramento da
  API para gravar o `server_id` local; assim um registro que não aparece na
  listagem do servidor (por exemplo, excluído no painel) não volta para pendente
  depois de sincronizado.
- Não depende de contrato novo na API do site: `GET /api/v1/records` já aceita
  `page` e `per_page` (até 50) e devolve a paginação do Laravel; o app passa a
  ler `last_page`/`total` em vez de descartar os metadados.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: **Histórico e exportação CSV** ganha atualização automática ao
  acessar, botão Atualizar, estados de carregando/erro/offline, horário de
  atualização, paginação de 20 com Carregar mais e exibição de todos os locais
  quando não há servidor; **Reconciliação do histórico local** passa a deixar o
  servidor vencer para registros sincronizados, incluindo registros abertos e
  campos não relacionados ao encerramento, preservando pendências locais.

## Impact

- Afetados `src/screens/History.vue`, `src/api.ts` (listagem paginada e leitura
  da paginação), `src/queue.ts` (`reconcileServerRecords`), `src/App.vue`
  (gatilho de re-toque na aba ativa), `src/screens/Dashboard.vue` (herda a
  reconciliação corrigida), um módulo puro novo para janela/paginação do
  histórico se necessário, `src/styles.css` (reaproveita `botao-atualizar`,
  `spinner` e estilos de aviso existentes) e testes unitários correspondentes.
- `README.md` atualizado se descrever o comportamento do Histórico.
- Sem novas dependências: Vue 3.5.47, TypeScript 5.9.3, Vite 8.4.2 e Vitest
  5.1.2 já são as versões reais do `frota-app`.
- Sem mudança de contrato na API do site; nenhuma alteração no store
  `../omr-site/openspec` é necessária.

## Fora de escopo

- Filtros ou busca no Histórico (por data, equipamento ou situação).
- Rolagem infinita: o carregamento de mais registros é pelo botão explícito.
- Alterar o tamanho de página ou o comportamento do Dashboard (continua com os
  cinco últimos registros e o botão Atualizar já existente).
- Editar, reabrir ou excluir registros no aplicativo.
- Alterar endpoints, regras ou paginação da API do site.
- Guardar no aparelho metadados de quais páginas já foram carregadas entre
  sessões; a janela carregada é a da sessão atual e o espelho local continua
  com os registros já reconciliados.
- Relatórios gerenciais ou exportação CSV paginada no servidor.
