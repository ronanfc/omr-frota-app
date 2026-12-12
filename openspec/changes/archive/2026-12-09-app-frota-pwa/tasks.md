## 1. Estrutura do PWA

- [x] 1.1 Criar `frota-app/package.json` com `vue` 3.5.47 e `idb` 8.0.4; em dev `vite` 8.4.2, `@vitejs/plugin-vue` 6.1.1, `typescript` 5.9.3, `vue-tsc` 3.4.1, `@vue/tsconfig` 0.9.1, `vite-plugin-pwa` 2.0.0, `vitest` 5.1.2 e `fake-indexeddb` 6.2.9; scripts `dev`, `build` (com `vue-tsc --noEmit` antes do `vite build`), `test` e `typecheck`
- [x] 1.2 Criar `frota-app/vite.config.ts` com `base: '/frota/'`, `build.outDir: '../omrconstrucoes/public/frota'`, `emptyOutDir: true` e servidor em `0.0.0.0:5174` com proxy de `/api` para `http://nginx`
- [x] 1.3 Criar `tsconfig.json` estendendo `@vue/tsconfig`, com `strict: true`, aliases de `src` e inclusão de `env.d.ts`
- [x] 1.4 Configurar `vite-plugin-pwa` com manifesto (nome "OMR Frota", cores do MVP, `display: standalone`, `start_url: /frota/`) e service worker com pré-cache do build
- [x] 1.5 Gerar ícones 192 px e 512 px em `frota-app/public/` a partir de `omrconstrucoes/public/brand/omr-logo.png` e referenciá-los no manifesto
- [x] 1.6 Criar `index.html` e `src/main.ts` montando o app Vue em `#root`
- [x] 1.7 Adicionar o serviço `pwa` ao `compose.yaml` da raiz (Node 22, mounts `./frota-app:/app` e `./omrconstrucoes:/omrconstrucoes`, porta 5174, `npm install && npm run dev`) e rodar `docker compose up -d pwa` a partir de `/home/ronan/omr`
- [x] 1.8 Rodar `docker compose exec -T pwa npm install` e depois `bash bin/restaurar-permissoes.sh` a partir de `/home/ronan/omr`
- [x] 1.9 Criar `frota-app/README.md` com como rodar, testar, checar tipos, buildar e instalar no celular
- [x] 1.10 Servir `manifest.webmanifest` como `application/manifest+json` no Nginx e confirmar o cabeçalho com `curl -I`
- [x] 1.11 Adicionar ao Nginx o `location /frota/` com `index index.html` e fallback para `/frota/index.html`, para o build estático ser servido sem cair no Laravel

## 2. Camada de dados

- [x] 2.1 Criar `src/db.ts` tipado com os stores `records`, `equipments`, `settings` e `dashboard_cache` via `idb`
- [x] 2.2 Criar `src/types.ts` com os tipos do contrato (`User`, `Equipment`, `OperationRecord`, `QueuedRecord`, `Session`, `SyncStatus`) e os enums de situação/parada
- [x] 2.3 Criar `src/settings.ts` (API na própria origem `/api/v1`, token, dados do usuário `id`/`nome`/`papel`, nome do aparelho, limpar sessão e cache do dashboard)
- [x] 2.4 Criar `src/api.ts` (login, logout, `me`, atualizar o próprio nome, listar equipamentos, enviar registro multipart, listar registros da própria conta com `mine=1&per_page=5`) com mapeamento de erro em português e 401 disparando logout e limpeza do cache do dashboard; não implementar chamada de atualização de equipamento
- [x] 2.5 Criar `src/queue.ts` (adicionar com `crypto.randomUUID()` e `user_id` do usuário autenticado, listar do mais recente ao mais antigo, listar pendentes e contar pendentes por usuário, marcar sincronizado, marcar erro)
- [x] 2.6 Criar `src/sync.ts` (envio sequencial apenas dos registros do usuário autenticado, dispara ao abrir, no evento `online`, após salvar com conexão e manual; nunca remove registro pendente com falha e nunca envia registro de outro usuário)
- [x] 2.7 Criar `src/csv.ts` exportando com BOM, separador `;`, escape de aspas e filtro pelos registros do usuário autenticado
- [x] 2.8 Criar `src/dashboard.ts` com a fusão de cache do servidor e pendentes locais: deduplicar por `client_uuid`, ordenar por data/hora e cortar em cinco, sempre filtrando por `user_id`
- [x] 2.9 Criar `src/equipments.ts` com o cache tipado da lista de equipamentos e o carregamento online com fallback offline
- [x] 2.10 Criar testes `src/queue.test.ts`, `src/csv.test.ts`, `src/sync.test.ts` e `src/dashboard.test.ts` com `fake-indexeddb`, cobrindo persistência após recriar o banco lógico, reenvio sem duplicar, falha mantendo pendente, isolamento por usuário, deduplicação e limite de cinco
- [x] 2.11 Rodar `docker compose exec -T pwa npm test` e ver os testes verdes

## 3. Telas

- [x] 3.1 Criar `src/components/Avatar.vue` com foto em cache, fallback de iniciais e atualização quando a `avatar_url` muda
- [x] 3.2 Criar `src/screens/Login.vue` (apenas e-mail e senha; a API é a própria origem, sem campo de servidor) e cair no dashboard após sucesso
- [x] 3.3 Criar o shell `src/App.vue` com cabeçalho (avatar, nome do operador e acesso aos ajustes) e abas Início, Novo registro e Histórico; sem token, mostrar o login; a tela inicial é o dashboard; não criar aba nem tela de Frota
- [x] 3.4 Criar `src/screens/Dashboard.vue` com saudação, avatar ou iniciais do operador, aviso e contagem de pendentes do usuário, atalho para Novo registro, os últimos cinco registros da conta (cache + pendentes), estado de sincronização por item, data da última atualização, estados vazio/offline/erro e ação de atualizar
- [x] 3.5 Criar `src/screens/NewRecord.vue` com todos os campos do MVP, bloco de parada condicional, data/hora atuais, captura pela câmera traseira e lista de equipamentos somente leitura a partir do cache
- [x] 3.6 Criar `src/screens/History.vue` com a lista dos registros do usuário autenticado no aparelho, estado de sincronização por registro, tentar novamente e exportação CSV
- [x] 3.7 Criar `src/screens/Settings.vue` com sincronização manual, pendentes do usuário, dados do operador (nome editável com validação e bloqueio offline, foto com trocar/remover) e sair com aviso de pendências
- [x] 3.8 Criar `src/styles.css` reproduzindo o tema escuro e a responsividade do MVP (390 px sem quebrar), incluindo o dashboard
- [x] 3.9 Registrar o service worker e o prompt de instalação no `src/main.ts`
- [x] 3.10 Rodar `docker compose exec -T pwa npm run typecheck` e corrigir todos os erros de tipo
- [x] 3.11 Adicionar o botão discreto de instalação no canto superior direito do cabeçalho, visível apenas quando `beforeinstallprompt` estiver disponível, e escondê-lo após `appinstalled`

## 4. Perfil do operador

- [x] 4.1 Criar `src/avatar.ts` (baixar `avatar_url` de login e `me`, guardar Blob no IndexedDB por `user_id`, criar/revogar object URL, usar iniciais como fallback, invalidar quando a URL mudar e limpar no logout, 401 e troca de operador)
- [x] 4.2 Adicionar `uploadAvatar`, `deleteAvatar` e `updateProfileName` em `src/api.ts` (`POST` e `DELETE /api/v1/me/avatar`, multipart com campo `photo`; `PATCH /api/v1/me` com `name`) com erros em português
- [x] 4.3 Criar compressão da foto no cliente com canvas (lado maior 512 px, WebP/JPEG com qualidade ~0,85 e resultado abaixo de 2 MB) antes do upload
- [x] 4.4 Exibir o avatar no cabeçalho e no dashboard, com fallback de iniciais, usando o componente em `App.vue` e `Dashboard.vue`
- [x] 4.5 Adicionar a seção Perfil em `src/screens/Settings.vue`: editar o nome com validação de 1–120 caracteres e gravar em `settings` no sucesso; trocar a foto pela câmera/galeria; remover; bloquear tudo sem conexão com aviso; estado de envio e mensagens de erro
- [x] 4.6 Criar `src/avatar.test.ts` com `fake-indexeddb` cobrindo cache por usuário, fallback de iniciais, invalidação por `avatar_url`, limpeza no logout/401, compressão e falha de upload mantendo a foto anterior
- [x] 4.7 Criar `src/profile.test.ts` cobrindo atualização do nome em `settings` e no cabeçalho, nome vazio recusado, nome acima de 120 caracteres recusado, bloqueio offline e falha mantendo o nome anterior
- [x] 4.8 Rodar `docker compose exec -T pwa npm test` e ver os testes de perfil verdes

## 5. Verificação

- [x] 5.1 Rodar `docker compose exec -T pwa npm test` e confirmar a suíte de unidade verde
- [x] 5.2 Rodar `docker compose exec -T pwa npm run typecheck` e confirmar zero erros de tipo
- [x] 5.3 Rodar `docker compose exec -T pwa npm run build` e confirmar `omrconstrucoes/public/frota/index.html`, `manifest.webmanifest` e o service worker gerados
- [ ] 5.4 Verificar manualmente em `/frota/`: o ícone de instalação aparece na barra de endereço e o botão discreto do cabeçalho abre a confirmação do navegador; login cai no dashboard; a lista mostra no máximo cinco registros da conta; um registro de outro usuário não aparece; um registro salvo em modo avião aparece como pendente; reabrir offline mostra o cache; a barra inferior não oferece aba Frota; o formulário lista os equipamentos em cache sem opção de edição; a instalação no Android funciona
- [ ] 5.5 Verificar manualmente o celular compartilhado: A deixa um pendente e sai, B entra e não vê o registro de A, o pendente não é enviado com o token de B, A volta e o registro aparece e sincroniza
- [ ] 5.6 Verificar manualmente em `/frota/`: lançamento com o bloco de parada e equipamento escolhido da lista em cache, salvar em modo avião, voltar a rede e confirmar o registro no MySQL e no painel
- [ ] 5.7 Verificar manualmente o CSV exportado (abre no Excel com acentos e separador de colunas correto e contém apenas os registros do usuário autenticado)
- [x] 5.8 Rodar `bash /home/ronan/omr/bin/restaurar-permissoes.sh` e `bash /home/ronan/omr/bin/verificar-permissoes.sh` no final
- [ ] 5.9 Verificar manualmente o perfil do operador: admin envia nome e foto no painel e eles aparecem no app; corrigir o nome pelo app atualiza cabeçalho, dashboard e painel; lançamentos antigos mantêm o nome da época; trocar a foto pelo app reflete no painel; remover volta às iniciais nos dois; offline bloqueia nome e foto; um segundo operador no mesmo aparelho não vê nome nem foto do anterior
