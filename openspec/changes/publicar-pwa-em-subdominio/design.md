## Context

Ver `proposal.md` — Why. O estado atual que condiciona o desenho:

- `frota-app/vite.config.ts` usa `base: '/frota/'`, manifesto com `start_url`/`scope` em `/frota/`, `navigateFallback: '/frota/index.html'` e `build.outDir: '../omr-site/public/frota'`.
- `index.html` referencia `/frota/icons/favicon-32.png` e `/frota/brand/...`; o link do ícone Apple aponta para `/apple-touch-icon.png?v=2` na raiz da origem que serve o app (hoje o site).
- `src/settings.ts` retorna `apiBaseUrl() = '/api/v1'` fixo; `src/api.ts` monta todas as chamadas a partir dele.
- O `frota-app` não tem `.gitignore` e versiona `node_modules/` (milhares de arquivos).
- O ambiente local roda o Vite em `https://<host>:5174/frota/` com proxy `/api` para `https://nginx`; o Nginx local serve o build em `omr-site/public/frota/` em `/frota/`. O alvo local passa a espelhar produção em `https://frota.omrconstrutora.localhost`, com o site/API em `https://omrconstrutora.localhost`; certificado, server block e mount do Compose ficam na change de infraestrutura `../openspec/changes/pwa-subdominio-local`.
- A hospedagem alvo é compartilhada (HostGator), sem Node no servidor, com o site Laravel em `public_html/site/public` e o PWA em uma pasta própria de subdomínio (`public_html/frota` ou equivalente definido no painel). O certificado HTTPS do subdomínio é obrigatório para service worker, câmera e instalação.
- O PWA usa token pessoal do Sanctum em `Authorization: Bearer`; não usa cookie de sessão nem CSRF. A API no domínio do site aceitará CORS pela change irmã `../omr-site/openspec/changes/cors-pwa-subdominio`.

## Goals / Non-Goals

**Goals:**
- Tornar o build do PWA independente do site e publicável na raiz de um subdomínio HTTPS, em produção (`frota.<dominio-do-site>`) e em desenvolvimento (`https://frota.omrconstrutora.localhost`).
- Manter o endereço da API como configuração de deploy, sem domínio de produção literal no repositório, e sem campo de endereço na interface.
- Preservar instalação, service worker, fila offline, OCR online com fallback manual e credenciais offline na nova origem.
- Entregar um artefato estático com cabeçalhos corretos em Apache/LiteSpeed e um roteiro de deploy reproduzível na HostGator compartilhada.

**Non-Goals:**
- Configurar DNS, subdomínio ou SSL no painel da HostGator por automação.
- Introduzir Node ou pipeline de build no servidor compartilhado.
- Mudar telas, fluxo offline, contrato de dados da API ou autenticação.
- Migrar dados de instalações antigas em `/frota/`.
- Implementar CORS no site (change irmã).

## Decisions

### Base `/` na raiz do subdomínio

Usar `base: '/'`, `start_url: '/'`, `scope: '/'` e `navigateFallback: '/index.html'`. O PWA passa a ser dono da origem inteira, então caminhos absolutos de ícone, marca e assets ficam na raiz. Alternativa descartada: manter `/frota/` dentro do subdomínio; exigiria configurar um diretório extra na hospedagem e deixaria a URL final com um prefixo sem significado.

### API em `VITE_API_BASE_URL`

`apiBaseUrl()` lê `import.meta.env.VITE_API_BASE_URL`, remove barra final e usa `/api/v1` quando ausente. O arquivo `.env.production` fica fora do Git e um `.env.production.example` (ou instrução no README) mostra o formato com placeholder de domínio, sem URL de produção literal no repositório. O build de produção recebe a URL absoluta do domínio do site, por exemplo `https://<dominio-do-site>/api/v1`, via `.env.production` local ou `-e VITE_API_BASE_URL=...` no `docker compose exec/run`. Alternativa descartada: resolver o endereço em tempo de execução por um arquivo `config.json` baixado pelo app; adicionaria requisição e estado de erro extra sem necessidade, já que o build é feito por ambiente. Alternativa descartada: manter `/api/v1` relativo e colocar um proxy reverso no subdomínio; a hospedagem compartilhada não garante proxy reverso no subdomínio e adicionaria um ponto de falha.

### Build em `dist/` e deploy sem Node no servidor

`build.outDir` passa a `dist` (dentro de `frota-app`, esvaziado a cada build). O repositório de fontes fica fora do webroot (`~/frota-app`) e o artefato é enviado para a pasta do subdomínio (`~/public_html/frota/`) por rsync/SFTP ou Gerenciador de Arquivos. Alternativa descartada: commitar `dist/` no Git; aumenta o repositório e cria conflito a cada build. Alternativa descartada: instalar Node no servidor; a hospedagem compartilhada não oferece Node de forma confiável. O `npm run build` continua rodando no container `pwa` (Node 22, Vite 8.4.2), então o ambiente local não muda.

### Ícones e arquivos de raiz no build

Copiar `apple-touch-icon.png` e `apple-touch-icon-precomposed.png` para `frota-app/public/` (além de permanecerem em `omr-site/public/` para o site). O Vite copia `public/` para a raiz de `dist/`, então `/apple-touch-icon.png?v=2` resolve no subdomínio do PWA sem depender do site. Incluir os dois arquivos em `includeAssets` do Workbox se necessário para precache; o `.htaccess` não entra no precache porque o glob não inclui dotfiles.

### `.htaccess` versionado na fonte

Criar `frota-app/public/.htaccess`, copiado automaticamente para `dist/.htaccess`:

- `AddType application/manifest+json .webmanifest`;
- bloco `mod_deflate` protegido por `<IfModule mod_deflate.c>` para HTML, CSS, JS, JSON e manifest;
- bloco `mod_headers` protegido por `<IfModule mod_headers.c>` com `no-cache` para `index.html`, `sw.js` e `manifest.webmanifest`, cache curto para ícones/marca e `public, max-age=31536000, immutable` para `assets/*.js|css` (ajustável por `FilesMatch`/`Header`).
- HTTPS: exigido pelo service worker/câmera; o redirecionamento HTTP→HTTPS pode ficar no painel/AutoSSL ou em regra de rewrite documentada, sem bloquear o acesso antes do certificado estar ativo.

Alternativa descartada: configurar apenas no painel da hospedagem; o `.htaccess` versionado garante que o artefato leve as regras junto e seja testável por `curl`.

### Compatibilidade local

O ambiente local espelha produção: o Nginx local atende `https://frota.omrconstrutora.localhost` na porta 443 servindo `frota-app/dist` na raiz, com o certificado local contendo o SAN desse host e as mesmas regras de MIME/cache/compressão do `.htaccess` (`../openspec/changes/pwa-subdominio-local`). O build local recebe `VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1`, e o site local define `PWA_URL=https://frota.omrconstrutora.localhost` para o CORS da change irmã. O Vite dev continua disponível em `https://frota.omrconstrutora.localhost:5174/` (host adicionado a `allowedHosts`, base `/`, proxy `/api` para `https://nginx` encaminhando o cabeçalho `Host: omrconstrutora.localhost`, porque o subdomínio do PWA agora tem server block estático próprio e não atende `/api`) para desenvolvimento com HMR, mas o service worker e a instalação são testados pelo build servido pelo Nginx em 443. Alternativa descartada: manter o Vite apenas em `https://localhost:5174/`; não atenderia a URL local pedida (`https://frota.omrconstrutora.localhost`) nem reproduziria instalação/offline. Alternativa descartada: manter o site servindo o build em `/frota/`; perpetuaria a mesma origem que a mudança elimina. O bloco antigo `/frota/` em `omr-site/nginx/default.conf` deixa de ser o alvo de teste/deploy e pode ser removido ou mantido sem uso na change de infra local.

### Higiene do Git

Adicionar `.gitignore` ao `frota-app` com `node_modules/`, `dist/`, `.env.production` e arquivos locais de editor; remover `node_modules/` do índice com `git rm -r --cached node_modules` (o histórico antigo não é reescrito). Commitar as alterações pendentes atuais (ícones, `index.html`, README) antes do build de deploy evita publicar uma versão diferente da revisada.

## Risks / Trade-offs

- **Endereço de API errado ou ausente no build** → o app chamaria `/api/v1` no próprio subdomínio e falharia. Mitigação: teste unitário de `apiBaseUrl`, exemplo documentado, conferência por `curl`/DevTools no build publicado e README explícito de que produção e o build local no subdomínio exigem `VITE_API_BASE_URL` (produção aponta para o domínio do site; local aponta para `https://omrconstrutora.localhost/api/v1`).
- **`*.localhost` não resolve para a máquina de desenvolvimento a partir do celular** → no celular, `frota.omrconstrutora.localhost` aponta para o próprio aparelho, não para o Windows/WSL. Mitigação: o fluxo local com o subdomínio é para o navegador/desktop na máquina de desenvolvimento; testes em aparelho físico usam o subdomínio publicado (ou um mapeamento de hosts no aparelho fora desta change).
- **Certificado local sem o SAN de `frota.omrconstrutora.localhost`** → o navegador mostra aviso de certificado e o service worker/instalação não funcionam. Mitigação: a change de infra local inclui o SAN em `bin/gerar-certificados.sh`, regenera o certificado e documenta o `curl --cacert`/confiança no Windows.
- **CORS ou SSL mal configurados no domínio do site** → o app cai no comportamento de falha de comunicação e não sincroniza. Mitigação: change irmã de CORS com testes, HTTPS nos dois domínios e verificação de pré-flight por `curl` antes de instalar no celular.
- **HostGator sem `mod_headers`/`mod_deflate`** → cabeçalhos de cache/compressão não aplicados. Mitigação: diretivas protegidas por `IfModule` e conferência com `curl -I`; o app continua funcionando, só perde otimização.
- **Node ausente no servidor** → não é possível rodar build lá. Mitigação: artefato gerado no container local; documentar que `node_modules` e `dist` não são versionados; opcionalmente automatizar upload num passo futuro.
- **Nova origem, novo armazenamento** → IndexedDB, service worker e credenciais offline começam vazios no subdomínio. Mitigação: o PWA ainda não está em produção; após publicar, o operador installa e faz login uma vez online no novo endereço.
- **Service worker antigo em `/frota/`** → instalações de teste anteriores não são migradas. Mitigação: remover/abandonar a instalação antiga e instalar pela nova URL; o `autoUpdate` existente cuida das atualizações futuras.
- **Repositório grande por `node_modules` já commitado** → o histórico continua pesado mesmo após destrackear. Mitigação: remover do índice e `.gitignore`; reescrever histórico fica fora desta change.
- **Tesseract ausente na hospedagem** → OCR continua indisponível no servidor compartilhado e o app usa o preenchimento manual. Mitigação: nenhuma nesta change; o fallback manual já existe e o OCR não bloqueia o registro.

## Migration Plan

1. Aplicar a infraestrutura local da change `../openspec/changes/pwa-subdominio-local` (SAN no certificado, Nginx local e mount de `frota-app/dist`), a mudança de código/configuração/testes do `frota-app` e a change irmã de CORS no site; rodar `docker compose exec -T pwa npm test`, `docker compose exec -T pwa npm run typecheck`, `docker compose exec -T pwa npm run build` e a suíte do site.
2. Validar localmente: gerar o build com `VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1`, configurar `PWA_URL=https://frota.omrconstrutora.localhost` no `.env` local do site, abrir `https://frota.omrconstrutora.localhost`, instalar o PWA e testar login/offline/sincronização contra a API local.
3. No painel da HostGator: publicar o site em `public_html/site/public` com HTTPS, criar o subdomínio do PWA apontando para a pasta do build e ativar SSL; configurar `.env` do site (`PWA_URL` absoluto do subdomínio) e aplicar `config:cache`.
4. Gerar o build de produção com `VITE_API_BASE_URL` do domínio do site e enviar `frota-app/dist/` para a pasta do subdomínio; confirmar `manifest.webmanifest`, `sw.js`, `index.html`, ícones e `.htaccess` por `curl`.
5. Abrir o subdomínio no celular, instalar, fazer login online e testar registro offline, encerramento, OCR/manual e sincronização quando a rede volta.
6. Rollback: manter o build anterior (ou a revisão Git anterior do `frota-app`) para reenviar à pasta do subdomínio; no site, restaurar `PWA_URL` e CORS anteriores e rodar `config:cache`. Não há migração de banco nem de dados locais.
