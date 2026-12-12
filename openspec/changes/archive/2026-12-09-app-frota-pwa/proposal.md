## Why

O controle diário de frota da OMR hoje existe como página isolada que grava
apenas no `localStorage` do celular: cada aparelho tem a própria verdade, nada
chega ao escritório e um aparelho perdido leva os registros junto.

Esta mudança entrega o aplicativo de campo: PWA instalável, com o mesmo
formulário do MVP, que continua funcionando sem sinal e envia tudo ao servidor
quando a conexão volta. O operador entra com o e-mail e a senha da conta de
operador cadastrada pelo administrador no painel do site e cai no dashboard,
com os últimos cinco registros da própria conta e o que ainda está pendente de
envio.

O administrador cadastra o operador com foto, e essa mesma foto aparece no
aplicativo. O operador também pode corrigir o próprio nome e trocar ou remover
a própria foto pelo app, e o painel passa a exibir os dados atualizados.

Depende do contrato de API entregue pela mudança `frota-api` no store do site
(`../omrconstrucoes/openspec/`), incluindo o filtro `mine=1` e os campos
`client_uuid`/`user_id` na consulta de registros.

## What Changes

- **PWA em `frota-app/`**, em Vue 3 com Composition API e TypeScript, usando
  Vite, instalável no Android.
- **Instalação pelo navegador**: manifesto servido como
  `application/manifest+json`, ícones 192/512 e service worker, para o Chrome
  exibir o ícone de instalação na barra de endereço, mais um botão discreto no
  canto superior direito do app.
- **Publicação em `/frota/`** da mesma instância do site, pelo build em
  `../omrconstrucoes/public/frota/`: mesma origem da API, sem CORS e sem
  domínio embutido.
- **Dashboard do operador** como tela inicial depois do login: identificação do
  operador, registros pendentes do próprio usuário e os cinco registros mais
  recentes da conta, com cache para abrir offline.
- **Abas**: Início (dashboard), Novo registro e Histórico; Ajustes no cabeçalho.
- **Novo registro** com os campos do MVP e bloco de parada condicional.
- **Fila offline em IndexedDB**: o registro é gravado no aparelho antes de
  qualquer contato com o servidor, sobrevive ao fechamento do app, guarda o
  usuário que o criou e é enviado com `client_uuid` idempotente.
- **Sincronização** ao abrir, ao recuperar conexão e por ação manual, com
  estado por registro e motivo de falha visível.
- **Histórico** com exportação CSV (BOM e separador `;`).
- **Lista de equipamentos somente leitura** para o formulário, em cache para uso
  offline; o cadastro da frota fica no painel do site.
- **Perfil do operador** no dashboard e nos ajustes: exibe nome e foto
  cadastrados no painel, permite corrigir o próprio nome e trocar ou remover a
  própria foto pelo app, e usa as iniciais do nome quando não há foto. Nome e
  foto são salvos online; a imagem é reduzida no aparelho antes do envio.
- **Ajustes** com sincronização manual e saída.
- **Serviço `pwa`** no `compose.yaml` da raiz para desenvolvimento com HMR.

## Capabilities

### New Capabilities

- `fleet-pwa`: aplicativo instalável offline-first que consome a API, guarda a
  fila local e nunca perde um lançamento por falta de conexão.

### Modified Capabilities

- nenhuma. As capacidades do servidor (`fleet-equipment-catalog`,
  `fleet-shift-records`, `fleet-api-auth` e `fleet-operators`) pertencem ao
  store do site e não mudam com esta mudança.

## Impact

- **Novo diretório**: `frota-app/` na raiz `omr/`, com `package.json`,
  `vite.config.ts`, `tsconfig*.json`, `src/` e `public/`.
- **Compose**: serviço `pwa` (Node 22, porta 5174) com `./frota-app:/app` e
  `./omrconstrucoes:/omrconstrucoes` — o segundo mount é o que permite o build
  alcançar `public/frota/`.
- **Build**: `../omrconstrucoes/public/frota/`.
- **Nginx**: `location /frota/` com `index index.html` e fallback para o
  `index.html`; `manifest.webmanifest` servido como
  `application/manifest+json`.
- **Dependências**: `vue` 3.5.47 e `idb` 8.0.4; em dev `vite` 8.4.2,
  `@vitejs/plugin-vue` 6.1.1, `typescript` 5.9.3, `vue-tsc` 3.4.1,
  `@vue/tsconfig` 0.9.1, `vite-plugin-pwa` 2.0.0, `vitest` 5.1.2 e
  `fake-indexeddb` 6.2.9. Nenhuma biblioteca de estado ou de rotas: a UI é
  pequena e resolve com Composition API. A compressão da foto usa canvas do
  navegador.
- **Contrato de API**: `GET /api/v1/records?mine=1&per_page=5`, com
  `client_uuid` e `user_id` em cada item, entregue pela mudança `frota-api`.
  O app usa `GET /api/v1/equipments` apenas para a lista do formulário e não
  chama `PATCH /api/v1/equipments/{id}`. O login e `GET /api/v1/me` devolvem
  `avatar_url`; o app altera o próprio nome em `PATCH /api/v1/me`, envia a
  própria foto em `POST /api/v1/me/avatar` (campo `photo`) e remove em `DELETE
  /api/v1/me/avatar`.
- **IndexedDB**: novo store `dashboard_cache` (últimos registros do servidor por
  usuário), `user_id` nos registros da fila, nome do operador em `settings` e
  cache da foto do operador por `user_id`.
- **Permissões**: `npm install` no container escreve como root; rodar
  `bash /home/ronan/omr/bin/restaurar-permissoes.sh`.

## Fora de escopo

- API, tabelas, painel e autenticação por token (store do site).
- Dashboard gerencial ou agregado da frota inteira; o dashboard do app é do
  operador autenticado.
- Cadastro ou edição da frota no app: a lista de equipamentos é somente leitura
  para o formulário; modelo, identificação e horímetro são alterados no painel
  do site.
- Contador de registros do dia e relatórios gerenciais.
- Histórico consolidado da conta no servidor: o Histórico continua sendo a
  visão do aparelho, filtrada pelo usuário; o dashboard é a visão dos últimos
  cinco da conta.
- Loja de aplicativos (Play Store): instalação pelo navegador.
- Notificações push, geolocalização, assinatura digital.
- Múltiplas fotos por registro ou do operador, e histórico/auditoria de trocas
  de foto.
- Alteração do perfil sem conexão: nome e foto exigem conexão e não entram na
  fila offline.
- Edição de e-mail ou senha pelo app.
- Edição ou exclusão de registros no app.
- Exportação para outros formatos além de CSV.
- Migração de outras telas do site para Vue ou TypeScript.
