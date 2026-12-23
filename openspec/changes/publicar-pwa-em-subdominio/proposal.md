## Why

O aplicativo da frota hoje é publicado em `/frota/` na mesma origem do site, com build gerado dentro de `omr-site/public/frota`. Para colocar o PWA em produção na HostGator compartilhada, ele ficará na raiz de um subdomínio próprio (`frota.<dominio-do-site>`), enquanto o site e a API continuam no domínio principal. Em desenvolvimento local, o mesmo arranjo deve ser reproduzido em `https://frota.omrconstrutora.localhost`, com o site em `https://omrconstrutora.localhost`. Isso muda a origem do app, exige endereço de API configurável no build e um artefato estático publicável sem Node no servidor.

## What Changes

- **Publicação na raiz do subdomínio**: o build passa a usar `base: '/'`, manifesto com `start_url` e `scope` em `/`, fallback do Workbox em `/index.html` e caminhos de ícones e marca sem o prefixo `/frota/`. O app continua instalável (Android, iPhone e desktop) e funcionando offline na nova origem, tanto em produção (`frota.<dominio-do-site>`) quanto no ambiente local (`https://frota.omrconstrutora.localhost`).
- **API configurável no build**: `apiBaseUrl()` deixa de ser fixo em `/api/v1` e passa a ler `VITE_API_BASE_URL`, com `/api/v1` como padrão para o servidor de desenvolvimento do Vite. O endereço de produção (`https://<dominio-do-site>/api/v1`) e o endereço local (`https://omrconstrutora.localhost/api/v1`) são fornecidos no build por `.env.production`/variável de ambiente; nenhum domínio de produção literal fica no código ou no repositório.
- **Ícones na origem do PWA**: `apple-touch-icon.png` e `apple-touch-icon-precomposed.png` passam a ser gerados também na raiz do build do PWA, pois o `index.html` aponta para `/apple-touch-icon.png?v=2` no próprio subdomínio. Os ícones continuam existindo no site institucional para uso do site.
- **Build independente do site**: o resultado passa a ser gerado em `frota-app/dist/` (pasta de deploy própria), sem escrever em `omr-site/public/frota/`. Em produção o artefato é enviado para a pasta do subdomínio na hospedagem (`public_html/frota/`), com o repositório de fontes fora do webroot; em desenvolvimento local o Nginx local serve `frota-app/dist` em `https://frota.omrconstrutora.localhost`.
- **Compatibilidade com Apache/LiteSpeed**: `.htaccess` versionado em `frota-app/public/` (copiado para a raiz do build) define MIME de `.webmanifest`, compressão quando disponível, `no-cache` para `index.html`, `sw.js` e `manifest.webmanifest`, cache curto para ícones/marca e cache imutável para assets com hash. O redirecionamento HTTPS fica documentado como requisito da hospedagem. No Nginx local, as mesmas regras de cabeçalho são configuradas para reproduzir o comportamento de produção.
- **Deploy e testes documentados**: `README.md` ganha o roteiro de build local pelo container `pwa` (Node 22), envio por rsync/SFTP/Gerenciador de Arquivos e verificação por `curl` no subdomínio, incluindo que o servidor compartilhado não precisa de Node; o fluxo local com `https://frota.omrconstrutora.localhost` e o servidor de desenvolvimento Vite também ficam documentados.
- **Higiene do repositório**: `frota-app` passa a ter `.gitignore` (sem `node_modules/` e sem `dist/` versionados), com o `node_modules` já rastreado removido do índice do Git.
- **Mudança de contrato com o site**: o PWA chamará a API de outra origem. A API do site precisa aceitar CORS para a origem do subdomínio, com token Bearer e sem cookies; isso é especificado na change irmã `../omr-site/openspec/changes/cors-pwa-subdominio`.

## Capabilities

### New Capabilities

- nenhuma.

### Modified Capabilities

- `fleet-pwa`: o requisito de publicação e instalação passa a declarar o subdomínio dedicado com HTTPS na raiz `/` — em produção `frota.<dominio-do-site>` e em desenvolvimento `https://frota.omrconstrutora.localhost` —, a API configurada no build sem domínio de produção literal no repositório e o artefato estático compatível com hospedagem compartilhada e com o Nginx local.

## Impact

- **Configuração do app**: `vite.config.ts` (base, manifesto, Workbox, `outDir`), `index.html` (favicon, preload da marca, ícone Apple), `src/settings.ts` (`apiBaseUrl` por `VITE_API_BASE_URL`) e testes correspondentes.
- **Build e deploy**: `frota-app/public/` recebe os ícones da raiz e o `.htaccess`; build sai em `frota-app/dist/`; `frota-app/.gitignore` e remoção de `node_modules` do Git; `README.md` atualizado com o deploy na HostGator e a estrutura `public_html/site/public` + `public_html/frota`.
- **Desenvolvimento local**: o Vite em `/` continua usando `/api/v1` via proxy quando rodado diretamente e aceita o host `frota.omrconstrutora.localhost`; o build local servido pelo Nginx local em `https://frota.omrconstrutora.localhost` usa a API local em `https://omrconstrutora.localhost/api/v1`. O roteiro de teste de instalação deixa de depender de `omr-site/public/frota/`.
- **Site (change irmã)**: CORS em `../omr-site/openspec/changes/cors-pwa-subdominio`; `PWA_URL` aponta para o subdomínio do PWA (em produção o domínio do site e em desenvolvimento `https://frota.omrconstrutora.localhost`).
- **Infraestrutura local (change irmã)**: certificado com SAN `frota.omrconstrutora.localhost`, server block no Nginx local servindo `frota-app/dist`, mount no Compose e script de verificação em `../openspec/changes/pwa-subdominio-local`.
- **Dependências**: nenhuma nova; mantém Vite 8.4.2, vite-plugin-pwa 2.0.0, Vue 3.5.47 e Node 22 já usados no serviço `pwa`.
- **Operação**: o subdomínio, o certificado HTTPS e o document root ficam no painel da HostGator; a documentação registra os passos, sem automatizar o painel.
- **OpenSpec**: atualizar o contexto de `frota-app/openspec/config.yaml`, que hoje afirma que o app é servido em `/frota/` na mesma origem do site.

## Fora de escopo

- Implementar CORS ou qualquer mudança na API do site; isso fica na change irmã `../omr-site/openspec/changes/cors-pwa-subdominio`.
- Criar DNS, subdomínio ou certificado SSL automaticamente no painel da HostGator; o roteiro documenta a configuração manual.
- Configurar o certificado, o Nginx local e o mount do Compose para `frota.omrconstrutora.localhost`; isso fica na change de infraestrutura `../openspec/changes/pwa-subdominio-local`.
- Instalar Node.js ou executar `npm run build` no servidor compartilhado; o build acontece localmente pelo Compose.
- Migrar dados de uma instalação anterior em `/frota/`; o PWA ainda não está publicado em produção e a nova origem começa com IndexedDB vazio.
- Prover Tesseract/OCR na hospedagem compartilhada; o app continua com o preenchimento manual quando o OCR não está disponível.
- Publicação em lojas de aplicativos, notificações push e alterações nas telas, na fila offline ou no contrato de dados da API.
