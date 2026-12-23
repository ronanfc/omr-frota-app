## MODIFIED Requirements

### Requirement: Aplicativo instalável

O aplicativo SHALL ser publicado na raiz `/` de um subdomínio HTTPS dedicado ao PWA — `frota.<dominio-do-site>` em produção e `https://frota.omrconstrutora.localhost` em desenvolvimento —, com manifesto e service worker na própria origem, e SHALL poder ser instalado na tela inicial do Android e do iPhone sem loja de aplicativos. O manifesto MUST usar `start_url` e `scope` em `/` e MUST ser servido como `application/manifest+json`; os ícones de 192 px e 512 px, o ícone Apple de 180 px e o service worker MUST estar disponíveis na origem do PWA, e o aplicativo SHALL atender aos critérios de instalabilidade do navegador para que o ícone de instalação apareça na barra de endereço. O aplicativo SHALL exibir um botão discreto de instalação no canto superior direito quando o navegador oferecer a instalação.

#### Scenario: Instalação pelo navegador
- **WHEN** o operador abre a raiz do subdomínio do PWA no Chrome do Android ou no Safari do iPhone, em produção ou em `https://frota.omrconstrutora.localhost` com a CA local confiável
- **THEN** o navegador oferece instalar o aplicativo e ele abre em tela cheia com ícone próprio

#### Scenario: Subdomínio local de desenvolvimento
- **WHEN** o desenvolvedor abre `https://frota.omrconstrutora.localhost` com o certificado local confiável
- **THEN** o Nginx local serve o build do PWA na raiz com o mesmo manifesto, service worker, ícones e política de cache usados em produção, e a API é a do site local em `https://omrconstrutora.localhost/api/v1`

#### Scenario: Ícone de instalação na barra de endereço
- **WHEN** o aplicativo é aberto em contexto seguro no subdomínio e atende aos critérios do manifesto
- **THEN** o Chrome exibe o ícone de instalação na barra de endereço, sem precisar de ação do operador

#### Scenario: Botão discreto no cabeçalho
- **WHEN** o navegador oferece a instalação
- **THEN** o cabeçalho mostra um botão discreto de instalar que abre a confirmação do navegador e desaparece depois da instalação

#### Scenario: Navegador sem instalação disponível
- **WHEN** o navegador não oferece instalação (por exemplo, já instalado ou sem suporte)
- **THEN** o botão de instalar não aparece e o restante da tela permanece inalterado

#### Scenario: Manifesto e service worker na raiz do subdomínio
- **WHEN** o navegador carrega o aplicativo pela raiz do subdomínio
- **THEN** `manifest.webmanifest`, `sw.js` e `index.html` respondem nessa origem, o manifesto declara escopo `/` e o service worker controla as telas do aplicativo

#### Scenario: Ícone da tela de início no iPhone
- **WHEN** o Safari do iPhone busca o ícone da tela de início na raiz do subdomínio do PWA
- **THEN** ele recebe o PNG opaco de 180×180 com o logo da OMR, sem depender do domínio do site

#### Scenario: Endereço padrão é a própria origem
- **WHEN** o aplicativo roda em desenvolvimento sem `VITE_API_BASE_URL`
- **THEN** a API é usada na própria origem (`/api/v1`), sem campo de endereço na tela e sem endereço fixo no código-fonte; em produção o endereço vem da configuração de build descrita no requisito de endereço da API

### Requirement: Endereço da API configurável no build

O aplicativo SHALL obter a URL base da API de `VITE_API_BASE_URL` no momento do build, aceitando uma URL absoluta para a API no domínio do site em produção (`https://<dominio-do-site>/api/v1`) e no ambiente local (`https://omrconstrutora.localhost/api/v1`), e usando `/api/v1` como padrão quando a variável não é definida no servidor de desenvolvimento do Vite. O repositório MUST NOT conter domínio de produção literal em código, configuração ou exemplo; o endereço de produção MUST ser fornecido pela configuração de deploy. Todas as chamadas à API — login, verificação de sessão, perfil, avatar, equipamentos, registros, encerramento, OCR e logout — MUST usar essa base, com o token enviado em `Authorization: Bearer` e sem depender de cookie de sessão.

#### Scenario: Build de produção com API em outra origem
- **WHEN** o build é gerado com `VITE_API_BASE_URL` apontando para a API do domínio do site
- **THEN** todas as requisições do aplicativo vão para essa URL absoluta, com o caminho `/api/v1` preservado e o token no cabeçalho `Authorization`

#### Scenario: Desenvolvimento sem variável
- **WHEN** o servidor de desenvolvimento do Vite roda sem `VITE_API_BASE_URL`
- **THEN** o aplicativo chama `/api/v1` na própria origem do Vite, usando o proxy local já existente

#### Scenario: Build local servido no subdomínio
- **WHEN** o build é gerado com `VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1` e publicado em `https://frota.omrconstrutora.localhost`
- **THEN** o aplicativo local chama a API do site local na URL configurada, com `Authorization: Bearer` nas rotas autenticadas e CORS permitido para a origem `https://frota.omrconstrutora.localhost`

#### Scenario: API indisponível ou bloqueada
- **WHEN** a API configurada está sem conexão ou a requisição falha por erro de rede/CORS
- **THEN** o aplicativo trata como falha de comunicação, mantém a fila offline e o fluxo manual do horímetro e mostra as mensagens em português já existentes

#### Scenario: Nenhum domínio de produção no repositório
- **WHEN** o código-fonte, exemplos de ambiente e testes são inspecionados
- **THEN** nenhum arquivo contém o domínio de produção do site ou do PWA embutido como valor padrão

### Requirement: Build estático publicável em hospedagem compartilhada

O build de produção SHALL gerar um artefato estático autocontido em `frota-app/dist/`, sem escrever em `omr-site/public/frota/`, pronto para ser enviado à pasta do subdomínio na hospedagem compartilhada e para ser servido pelo Nginx local em `https://frota.omrconstrutora.localhost`. O artefato SHALL conter um `.htaccess` compatível com Apache/LiteSpeed que declare `application/manifest+json` para `.webmanifest`, comprima os tipos de texto quando o módulo estiver disponível e aplique cache: `no-cache` para `index.html`, `sw.js` e `manifest.webmanifest`; cache curto para ícones e imagens de marca com nome estável; e cache imutável de um ano para os assets com hash em `assets/`. O Nginx local MUST aplicar as mesmas regras de MIME, cache e compressão ao servir o artefato.

#### Scenario: Build não toca o site
- **WHEN** o build de produção do PWA é executado
- **THEN** os arquivos são gerados somente em `frota-app/dist/` e `omr-site/public/frota/` não é criado nem alterado

#### Scenario: Manifesto com MIME correto no Apache
- **WHEN** o navegador baixa `https://<subdominio-do-pwa>/manifest.webmanifest`
- **THEN** a resposta traz `Content-Type: application/manifest+json` e `Cache-Control: no-cache`

#### Scenario: Service worker e HTML sem cache longo
- **WHEN** o navegador baixa `sw.js` ou `index.html` no subdomínio
- **THEN** a resposta traz `Cache-Control: no-cache`, permitindo que a atualização do app chegue na próxima abertura

#### Scenario: Assets com hash em cache imutável
- **WHEN** o navegador baixa um arquivo JavaScript ou CSS de `assets/` cujo nome contém hash
- **THEN** a resposta permite cache público de um ano como imutável

#### Scenario: Ícones e marca na raiz do build
- **WHEN** o build é publicado na pasta do subdomínio
- **THEN** `apple-touch-icon.png`, `apple-touch-icon-precomposed.png`, `icons/` e `brand/` existem na raiz do artefato

#### Scenario: Nginx local serve o mesmo artefato
- **WHEN** o Nginx local recebe uma requisição para `https://frota.omrconstrutora.localhost/manifest.webmanifest`, `sw.js` ou `index.html`
- **THEN** ele serve os arquivos de `frota-app/dist` com `Content-Type` de manifesto e `Cache-Control: no-cache` para os arquivos estáveis, e com cache imutável para os assets de `assets/`, sem exigir PHP
