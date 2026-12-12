## Context

Ver `proposal.md` para o motivo e `../omrconstrucoes/openspec/changes/frota-api/`
para o contrato de API. O que molda o cliente:

- O aparelho é um Android de obra, com sol, luva e sinal instável.
- O app é servido pela mesma origem do site, em `/frota/`.
- O operador precisa ver, ao entrar, os próprios últimos lançamentos e o que
  ainda está pendente.
- O operador tem um nome e uma foto, compartilhados com o painel, e pode
  corrigi-los pelo app; o aparelho pode ficar sem sinal.
- O time mantém Vue 3 com TypeScript, então a stack do app segue essa
  experiência.
- O container Node 22 já existe no Compose; o app ganha um serviço próprio.

## Goals / Non-Goals

**Goals:**
- Um caminho único de lançamento: formulário → IndexedDB → API → MySQL.
- Nenhum lançamento perdido por falta de rede ou fechamento do app.
- Nenhuma duplicata ao reenviar a fila.
- Abrir no dashboard com os últimos cinco registros da conta, inclusive
  offline.
- Nome e foto do operador em sincronia com o painel, exibidos inclusive
  offline.
- Instalação no Android sem loja.

**Non-Goals:**
- API, painel, autenticação por token (store do site).
- Dashboard gerencial ou agregado da frota inteira.
- Cadastro ou edição da frota no app; a lista de equipamentos é somente leitura
  para o formulário e a correção fica no painel do site.
- Alteração de perfil offline: nome e foto exigem conexão e não entram na fila
  de registros.
- Múltiplas fotos do operador e histórico/auditoria de trocas.
- Edição de e-mail ou senha pelo app.
- Contador de registros do dia e histórico consolidado da conta.
- Edição/exclusão de registros no app.
- Push, geolocalização, assinatura, múltiplas fotos por registro.

## Decisions

### 1. Vue 3 + TypeScript + Vite 8, PWA compilado para `../omrconstrucoes/public/frota/`

Versões conferidas no registro npm: `vue` 3.5.47, `vite` 8.4.2,
`@vitejs/plugin-vue` 6.1.1 (peer `vue ^3.2.25` e `vite ^5–^8`),
`typescript` 5.9.3, `vue-tsc` 3.4.1, `@vue/tsconfig` 0.9.1,
`vite-plugin-pwa` 2.0.0 (peer `vite ^3–^8`, Node ≥ 20.19) e `idb` 8.0.4.
O projeto já usa Vite 8, então não há segunda ferramenta de build.

Vue 3 com Composition API e TypeScript foi escolhido porque é a stack em que o
time tem mais experiência, o que pesa mais na manutenção do que a diferença de
tamanho do runtime. A tipagem cobre o contrato da API, os estados da fila e os
enums de situação/parada, onde um erro silencioso custa caro. `vue-tsc` roda no
build para impedir que um erro de tipo chegue ao aparelho.

Servir o build em `/frota/` resolve de uma vez: sem CORS, sem domínio embutido
e instalação funcionando no Android.

Alternativas descartadas:
- **React 19**: era a implementação inicial; foi trocada porque o time não tem
  a mesma fluência e o custo de manutenção supera a economia de reescrita.
- **React Native/Expo, Flutter, Ionic**: exigem Android SDK ou conta de build
  que o ambiente não tem, e o requisito é uma tela por aba.
- **Serviço em outra porta/host**: obrigaria CORS e endereço fixo no bundle.
- **JavaScript sem tipos**: mais rápido de escrever, mas não protege o contrato
  da API nem a fusão da fila, que são os pontos mais frágeis.

### 2. Fila offline em IndexedDB

O MVP guardava tudo em `localStorage`, que tem ~5 MB e só aceita string: uma
foto de celular em base64 consome o orçamento em poucos lançamentos. `idb`
8.0.4 dá acesso a IndexedDB com Blob, transações e índice por `client_uuid`.

Bancos locais: `records` (registro + Blob da foto + estado + `user_id`),
`equipments` (cache da última lista), `settings` (token, dados do usuário e
nome do aparelho) e `dashboard_cache` (últimos registros devolvidos pelo
servidor, por usuário, com a data da atualização).

Alternativas descartadas:
- **Background Sync API**: suporte irregular e difícil de depurar no aparelho.
- **Service worker enviando sozinho**: complica o estado de erro na tela.
- **SQLite/WASM**: peso desproporcional a quatro stores.

### 3. Sincronização explícita e visível

Dispara ao abrir, no evento `online`, depois de salvar um registro com conexão
e no botão Sincronizar. Envio sequencial,
com estado por registro (pendente, sincronizado, erro) e motivo de falha
visível. Registro com falha nunca é removido do aparelho; registro
sincronizado permanece como cópia local, filtrada pelo usuário, e a verdade
canônica é o servidor.

A fila guarda o `user_id` de quem criou cada registro. A sincronização envia
somente os registros do usuário autenticado, porque o servidor atribui o
lançamento ao dono do token; enviar o pendente de outro operador gravaria o
registro na conta errada. Os pendentes de outros usuários ficam no aparelho,
ocultos, até o dono entrar de novo.

Alternativas descartadas:
- **Fila em memória**: perde tudo ao fechar o app.
- **Enviar toda a fila com o token atual**: atribui lançamentos ao usuário
  errado.
- **Bloquear o logout com pendências**: impede o uso offline por outro
  operador.

### 4. Idempotência gerada no aparelho

`crypto.randomUUID()` antes de enfileirar; o mesmo valor vai em todas as
tentativas. O servidor garante unicidade e devolve sucesso para repetição.

Alternativa descartada: gerar o identificador no envio — uma falha de rede
depois do processamento perderia a referência.

### 5. Endereço do servidor é configuração do sistema

A API é sempre consumida na própria origem (`/api/v1`), porque o app é servido
em `/frota/` pela mesma instância do site. O endereço não aparece na tela:
quem define o host é o deploy (Nginx/Compose), não o operador. No site, o app
em `http://omrconstrutora.localhost:8001/frota/` usa o próprio `/api/v1`. No
servidor de desenvolvimento do Vite (`http://localhost:5174/frota/`), o proxy
encaminha `/api` para o Nginx.

Alternativas descartadas:
- **Campo de endereço na tela**: transfere ao operador uma configuração de
  infraestrutura e permite apontar o app para um servidor errado.
- **`VITE_API_URL` em build**: amarraria o artefato ao hostname e violaria a
  regra de não depender de host.

### 6. Foto em multipart, guardada como Blob na fila

A foto capturada pela câmera traseira é comprimida no cliente, guardada como
Blob no IndexedDB e enviada em multipart junto do registro. Ela só sai do
aparelho quando o registro é aceito.

Alternativas descartadas: base64 no JSON (aumenta ~33%), upload em duas etapas
(mais estados para a fila).

### 7. CSV no cliente

Exportação com BOM e separador `;`, para abrir no Excel em português.
Alternativa descartada: endpoint CSV no servidor — exige autenticação de
download e um escopo que o MVP não pede.

### 8. Testes

`vitest` 5.1.2 + `fake-indexeddb` 6.2.9 sobre a fila, o CSV, o cliente HTTP, o
perfil e a fusão do dashboard (módulos TypeScript sem DOM), mais `vue-tsc` para
checar os tipos e uma verificação de build que confere manifesto e service
worker gerados. Alternativa descartada nesta fase: testes de componente com
Testing Library/Vue Test Utils — o custo de ambiente não paga o retorno em um
MVP de tela única.

### 9. Dashboard inicial com escopo de conta

O app abre no dashboard depois do login e sempre que houver token. A lista
mostra no máximo cinco registros, consultados em
`GET /api/v1/records?mine=1&per_page=5`. O servidor devolve também
`client_uuid` e `user_id`, o que permite ao cliente:

1. ler o cache do usuário e renderizar imediatamente;
2. buscar os cinco no servidor quando houver conexão;
3. fundir com os pendentes locais do mesmo usuário;
4. deduplicar por `client_uuid`, ordenar por data/hora e cortar em cinco.

O `dashboard_cache` guarda apenas a última página do servidor, com
`cached_at`; os pendentes são fundidos na hora da renderização, não no cache,
para não ficarem presos a um estado antigo. O cache é separado por `user_id` e
apagado no logout e no 401. A lista é atualizada ao abrir, ao voltar para a aba
Início, ao recuperar conexão, depois de sincronizar e por ação manual.

Alternativas descartadas:
- **Só IndexedDB local**: não atende “registros da conta” em outro aparelho.
- **Endpoint agregado de dashboard**: mais contrato e mais servidor para uma
  lista de cinco.
- **Histórico da conta agora**: exigiria paginação e cache no Histórico; fica
  para uma evolução, mantendo o Histórico como visão do aparelho filtrada pelo
  usuário.
- **Biblioteca de rotas**: o app tem duas rotas (login e shell) e uma aba
  ativa; estado local resolve sem dependência nova.

### 10. Identidade do operador no cache e na fila

O login devolve os dados básicos do usuário e o `/me` os confirma. O app guarda
`id`, `nome` e papel em `settings`, usa o `id` como chave do cache do dashboard
e grava o mesmo `id` em cada registro da fila. Quando o operador corrige o nome,
o app atualiza `settings` e a tela sem trocar o `id` nem os registros. O
histórico e a contagem de pendentes também filtram por esse `id`, para que um
celular compartilhado não mostre o lançamento de um operador para outro. Conta
desativada recebe 403 no login e o app mostra a mensagem sem guardar token nem
dados do usuário.

Ao sair, o app avisa quantos registros do usuário atual ficam pendentes. O
logout não apaga a fila; apenas token, dados do usuário, cache do dashboard e
cache do avatar. Os pendentes de outros usuários continuam ocultos até o dono
entrar.

Alternativa descartada: identificar o dono apenas pelo nome digitado no
formulário — é texto livre e não serve como chave de autorização.

### 11. Cadastro da frota fica no painel do site

A aba Frota e a edição de modelo, identificação e horímetro saem do app. A lista
de equipamentos continua sendo baixada por `GET /api/v1/equipments`, guardada no
store `equipments` e usada somente para preencher o formulário, inclusive
offline. O app não chama `PATCH /api/v1/equipments/{id}`. Correções de cadastro
são feitas no painel Filament do site.

Alternativas descartadas:
- **Manter a aba Frota somente leitura**: não acrescenta nada ao formulário e
  ocupa uma aba em uma tela de 390 px.
- **Manter a edição no celular**: digitar modelo e identificação em campo com
  luva é propenso a erro, e o painel já cobre a correção com histórico.

### 12. Perfil do operador: nome no servidor e avatar com Blob em cache

**Nome.** O nome exibido é o `name` da conta, guardado em `settings` e vindo do
login e do `/me`. Nos ajustes, o operador edita o nome e salva com `PATCH
/api/v1/me`; o servidor valida de 1 a 120 caracteres e grava na conta do token.
No sucesso, o app atualiza `settings` e o cabeçalho/dashboard sem recarregar a
página. Renomear não reescreve os lançamentos porque cada registro guarda o nome
do operador no momento do envio. E-mail, senha e situação ativa continuam no
painel e não são editáveis no app.

**Foto.** O login e o `/me` devolvem `avatar_url` absoluto. O app baixa a imagem,
guarda o Blob no IndexedDB por `user_id` e exibe a partir do Blob com
`URL.createObjectURL`; a URL do servidor é a chave de invalidação. Sem foto ou
sem cache, o app usa as iniciais do nome. Dashboard e ajustes compartilham o
mesmo componente de avatar.

- **Atualização**: ao abrir, ao voltar ao dashboard e depois do upload, o app
  compara a `avatar_url` recebida com a guardada; se mudou, baixa e substitui o
  Blob. Cada upload gera nome novo no servidor, então a URL muda sozinha.
- **Envio**: `<input type="file" accept="image/*" capture="user">`; o app reduz
  o lado maior para 512 px e converte para WebP/JPEG com qualidade ~0,85 antes
  de enviar, para caber no limite de 2 MB. O `POST /api/v1/me/avatar` vai em
  multipart, campo `photo`.
- **Remoção**: `DELETE /api/v1/me/avatar`; no sucesso, o app apaga o Blob e volta
  às iniciais.
- **Somente online**: sem conexão, o salvamento do nome, a troca e a remoção da
  foto são bloqueados com aviso; não existe fila de perfil. A fila offline
  continua sendo só de registros.
- **Troca de operador, logout e 401**: apagam o Blob do usuário e o nome salvo
  no aparelho, sem tocar na foto nem nos dados do servidor. Como o cache é por
  `user_id`, B não vê a foto de A.
- **Processamento**: o servidor já corrige a orientação, recorta em quadrado e
  converte para WebP. A compressão no cliente é só para economizar banda e
  respeitar o limite de envio.

Alternativas descartadas:
- **Guardar só a URL**: o navegador pode despejar o cache e offline ficaria sem
  foto; também não há controle para apagar na troca de usuário.
- **Base64 no `settings`**: ~33% maior e string única, sem Blob.
- **Service worker cacheando a imagem**: mais uma camada de cache para limpar e
  versionar; o Blob por usuário resolve com o IndexedDB que já existe.
- **Fila offline de foto**: a foto não é lançamento; criaria conflito e
  sincronização parcial sem requisito.

### 13. Instalação pelo ícone do navegador e botão discreto

O Chrome só mostra o ícone de instalação na barra de endereço quando o app
cumpre os critérios de instalabilidade: manifesto válido com `name`/`short_name`,
`start_url`, `display: standalone`, ícones de 192 px e 512 px, service worker
com `fetch` e contexto seguro. O Vite gera o manifesto e o service worker; o
Nginx precisa servir `manifest.webmanifest` como
`application/manifest+json`.

Quando o navegador dispara `beforeinstallprompt`, o app guarda o evento e
mostra um botão de ícone discreto no canto superior direito do cabeçalho. O
clique chama `prompt()`; depois da instalação o botão desaparece. Não há banner
grande nem botão permanente em telas onde a instalação não está disponível.

Alternativas descartadas:
- **Banner fixo de instalação**: ocupa a primeira tela de um app de uso diário
  e vira ruído depois que o operador instala.
- **Botão sempre visível**: em navegador sem suporte ou com o app já instalado,
  o clique não teria efeito.
- **Instrução manual no README**: não descobre o ícone da barra de endereço.

## Risks / Trade-offs

- **Token guardado no aparelho** → XSS leria o token. O app não injeta HTML de
  terceiros e o service worker fica na mesma origem; a mitigação real é não
  guardar HTML não confiável e revogar o token no logout.
- **Câmera exige contexto seguro** → HTTPS ou host `localhost`/`*.localhost`.
  O app roda em `omrconstrutora.localhost`, que conta como seguro; em outro host
  da rede interna, é preciso HTTPS. Mitigação: documentar no README do app.
- **IndexedDB pode ser limpo pelo sistema** sob pressão de armazenamento →
  enviar assim que houver rede, mostrar pendências e exportar CSV como cópia.
- **`vite-plugin-pwa` 2.0.0 com Vite 8** é recente → o plugin declara `^8.0.0`,
  mas pode ter arestas. Mitigação: a verificação de build confere manifesto e
  service worker; fallback é registrar o service worker manualmente.
- **Relógio do celular errado** → data/hora vêm do aparelho; o servidor grava
  também `created_at` e o painel mostra os dois.
- **Duas fontes de verdade no histórico** → o app só remove o que ainda não foi
  enviado; sincronizado permanece como cópia local filtrada pelo usuário.
- **Dashboard depende do filtro `mine`** → se o app omitir o parâmetro, a API
  devolve registros de outros usuários. Mitigação: teste do cliente conferindo
  o parâmetro e teste de contrato com dois usuários.
- **Cache do dashboard desatualizado** → o operador pode ver uma lista antiga
  sem perceber. Mitigação: exibir a data da última atualização e atualizar ao
  abrir, ao voltar para a aba, ao recuperar conexão e após sincronizar.
- **Celular compartilhado** → dados do operador anterior continuam no aparelho.
  Mitigação: cache do dashboard apagado no logout/401, histórico e pendentes
  filtrados por `user_id`; a fila de outro usuário fica oculta, não é apagada.
- **Perfil do operador no celular compartilhado** → o próximo operador poderia
  ver o nome e a foto do anterior. Mitigação: nome e Blob em cache por `user_id`,
  apagados no logout/401/troca de operador; os dados no servidor não são
  afetados.
- **Foto grande ou em formato não suportado** → envio recusado ou lento.
  Mitigação: reduzir para 512 px no cliente, aceitar JPEG/PNG/WebP, respeitar o
  limite de 2 MB e mostrar a mensagem 422 em português.
- **Nome alterado não reescreve o histórico** → lançamentos antigos continuam com
  o nome da época. Mitigação: comportamento intencional, igual ao da exclusão do
  operador; o painel mostra o nome atual da conta, e o histórico preserva o que
  foi registrado no envio.
- **Edição de perfil sem conexão** → o operador pode achar que salvou o nome ou a
  foto. Mitigação: bloquear a edição sem conexão com aviso e não manter fila de
  perfil; a única fonte é o servidor.
- **Offline sem foto em cache** → o avatar não aparece. Mitigação: fallback de
  iniciais e manutenção do Blob até logout, 401 ou troca de usuário.
- **Foto em host com CORS restrito** → o download do Blob pode falhar se a
  imagem não estiver na mesma origem. Mitigação: em produção API e app são a
  mesma origem; quando o download falha, o app usa as iniciais e mantém o cache
  anterior, sem quebrar a tela.
- **Manifest servido com MIME errado** → o Chrome não considera o app instalável
  e o ícone da barra de endereço não aparece. Mitigação: location dedicada no
  Nginx com `application/manifest+json` e conferência com `curl -I`; o teste
  manual de instalação cobre o fluxo completo.
- **Pendente de outro operador pode ficar preso** → se o dono nunca voltar ao
  aparelho, o registro não é enviado. Mitigação: aviso no logout e registro
  visível quando o dono entrar; não há envio com token alheio.
- **Histórico e dashboard com escopos diferentes** → o dashboard é da conta; o
  Histórico é do aparelho. Mitigação: rótulos claros e evolução futura para o
  histórico da conta.
- **Cadastro da frota desatualizado no formulário** → modelo ou identificação
  alterados no painel podem não aparecer offline. Mitigação: atualizar a lista
  ao abrir e ao recuperar conexão; o codinome, que é a chave do formulário, é
  estável.
- **Erro de cadastro não é corrigível no celular** → o operador depende do
  escritório para corrigir modelo, identificação ou horímetro. Mitigação: a
  lista exibida no formulário é a do servidor e o painel é a fonte de correção;
  o app não oferece uma tela de edição que daria falsa autonomia.

## Migration Plan

1. Criar `frota-app/` com `package.json`, `vite.config.ts`, `tsconfig.json` e
   `index.html`.
2. Adicionar o serviço `pwa` ao `compose.yaml` da raiz, com os mounts
   `./frota-app:/app` e `./omrconstrucoes:/omrconstrucoes`, e subir.
3. Ajustar o Nginx: `location /frota/` com `index index.html` e fallback para
   `/frota/index.html`, e manifest como `application/manifest+json`.
4. `npm install` no container e `bash /home/ronan/omr/bin/restaurar-permissoes.sh`.
5. Implementar o perfil do operador junto do dashboard e dos ajustes: nome e
   foto vindos do servidor, cache local por usuário, edição do nome e
   upload/remoção da foto online.
6. `npm run typecheck`, `npm test` e `npm run build`, gerando
   `../omrconstrucoes/public/frota/`.
7. Rollback: remover `public/frota/`, o serviço `pwa` e reverter o
   `location /frota/` do Nginx. O site segue intacto.

## Open Questions

Nenhuma pendente que afete spec, abordagem ou tarefas.
