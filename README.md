# OMR Frota — PWA de campo

Aplicativo instalável para o operador lançar o dia da frota pelo celular. Grava
no aparelho antes de qualquer contato com o servidor, envia a fila quando a
conexão volta e mantém o dashboard com os últimos cinco registros da conta.

## Ambientes

A partir desta versão o PWA é publicado na raiz de um subdomínio próprio, em
produção e no desenvolvimento local:

| Ambiente | PWA | Site / API |
|---|---|---|
| Produção | `https://frota.<dominio-do-site>/` | `https://<dominio-do-site>/api/v1` |
| Local | `https://frota.omrconstrutora.localhost/` | `https://omrconstrutora.localhost/api/v1` |

O build é estático e autocontido em `frota-app/dist/`. O endereço da API é
configurado no build por `VITE_API_BASE_URL`; sem a variável, o servidor de
desenvolvimento do Vite usa `/api/v1` na própria origem (proxy para
`https://nginx`). Nenhum domínio de produção fica embutido no repositório.

## Como rodar e testar localmente

O app é orquestrado pelo Compose da raiz `/home/ronan/omr`, junto do site:

```bash
cd /home/ronan/omr
docker compose up -d pwa nginx
docker compose exec -T pwa npm install
bash bin/restaurar-permissoes.sh
```

Para gerar o build local e servi-lo pelo Nginx local com a CA local confiável:

```bash
cd /home/ronan/omr
docker compose exec -T \
  -e VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1 \
  pwa npm run build
docker compose exec -T pwa npm run check:dist
```

O Nginx local lê `frota-app/dist/` e responde em
<https://frota.omrconstrutora.localhost/> (porta 443, HTTPS). O site local e a
API ficam em <https://omrconstrutora.localhost>. No `.env` local do site,
`PWA_URL=https://frota.omrconstrutora.localhost` libera o CORS para essa origem.

O servidor de desenvolvimento do Vite continua disponível para HMR em
<https://frota.omrconstrutora.localhost:5174/> (ou
<https://<ip-da-maquina>:5174/> na rede local). O service worker fica desligado
no dev server; instalação e offline são testados pelo build servido pelo Nginx
em 443. O certificado de `../certs/` cobre `frota.omrconstrutora.localhost` e
é gerado por `bash bin/gerar-certificados.sh <ip>` na raiz.

> `*.localhost` no celular aponta para o próprio aparelho, não para a máquina
> de desenvolvimento. Por isso o endereço local é para o navegador da máquina;
> em celulares da rede local, valide no subdomínio publicado.

## Testes, tipos e build

```bash
cd /home/ronan/omr
docker compose exec -T pwa npm test
docker compose exec -T pwa npm run typecheck
docker compose exec -T pwa npm run build
docker compose exec -T pwa npm run check:dist
```

O `npm run build` gera `frota-app/dist/` (sem escrever em
`omr-site/public/frota/`). O `check:dist` valida manifesto, `sw.js`, ícones,
`.htaccess` e os caminhos da raiz; com `-e VITE_API_BASE_URL=...` no mesmo
comando, confere também a URL da API gravada no bundle.

## Deploy em produção (HostGator compartilhada)

Estrutura de pastas na hospedagem:

```text
/home/SEU_USUARIO/
├── frota-app/                  # repositório de fontes (fora do webroot)
└── public_html/
    ├── site/                   # repositório omr-site (Laravel)
    │   └── public/             # document root de <dominio-do-site>
    └── frota/                  # document root de frota.<dominio-do-site>
                                # somente o conteúdo de frota-app/dist/
```

No painel da HostGator:

1. Aponte o domínio principal para `public_html/site/public` (ou configure o
   equivalente permitido pelo painel) e publique o site Laravel em HTTPS.
2. Crie o subdomínio `frota.<dominio-do-site>` apontando para
   `public_html/frota` e ative o SSL/HTTPS (obrigatório para service worker e
   câmera).
3. No `.env` de produção do site, defina
   `PWA_URL=https://frota.<dominio-do-site>/` e rode
   `php artisan config:cache` (o CORS da API usa essa origem).
4. O servidor compartilhado não precisa de Node: o build é feito localmente no
   container `pwa` (Node 22) e enviado pronto.

Build de produção (na máquina de desenvolvimento, com o domínio real):

```bash
cd /home/ronan/omr
docker compose exec -T \
  -e VITE_API_BASE_URL=https://<dominio-do-site>/api/v1 \
  pwa npm run build
docker compose exec -T \
  -e VITE_API_BASE_URL=https://<dominio-do-site>/api/v1 \
  pwa npm run check:dist
```

Alternativamente, copie `frota-app/.env.production.example` para
`frota-app/.env.production` (ignorado pelo Git), preencha o domínio e rode
`docker compose exec -T pwa npm run build`.

Envio do artefato:

```bash
rsync -avz --delete /home/ronan/omr/frota-app/dist/ \
  USUARIO@SERVIDOR:~/public_html/frota/
```

Também é possível compactar `frota-app/dist/` e extrair em
`public_html/frota/` pelo Gerenciador de Arquivos/FTP. O `.htaccess` e a pasta
`assets/.htaccess` vão dentro do build.

Conferência após o deploy:

```bash
curl -I https://frota.<dominio-do-site>/
curl -I https://frota.<dominio-do-site>/sw.js
curl -I https://frota.<dominio-do-site>/manifest.webmanifest
curl -I https://frota.<dominio-do-site>/apple-touch-icon.png
```

Esperado: raiz e ícone 200; `manifest.webmanifest` com
`Content-Type: application/manifest+json` e `Cache-Control: no-cache`; `sw.js`
e `index.html` com `no-cache`; assets de `assets/` com cache imutável.

> O OCR do horímetro depende do binário `tesseract` no servidor. Em
> hospedagem compartilhada sem Tesseract o app continua funcionando e cai no
> preenchimento manual do horímetro.

## Instalar no Android e no iPhone

O PWA precisa de contexto seguro: use um endereço `https://` com a CA local
(`certs/omr-ca.crt`) instalada e confiável no aparelho no caso do ambiente
local. Os comandos de instalação da CA e o encaminhamento das portas pelo
Windows estão em `../certs/README.md`.

1. Gere o build e publique (no local: `https://frota.omrconstrutora.localhost`;
   em produção: `https://frota.<dominio-do-site>`).
2. No Android, abra o endereço no Chrome; no iPhone, abra no Safari.
3. Android: use o ícone de instalação da barra de endereço, o botão discreto
   no canto superior direito do app ou *Adicionar à tela inicial*. iPhone:
   toque em **Compartilhar** → **Adicionar à Tela de Início**.
4. Entre com a conta de operador cadastrada pelo administrador no painel.

A câmera também exige HTTPS (ou `localhost`). Em HTTP o servidor redireciona
para HTTPS e o service worker não registra.

## Contrato com o site

O app consome a API versionada em `VITE_API_BASE_URL` (padrão `/api/v1`),
definida no store `../omr-site/openspec/`:

- `POST /login`, `POST /logout`, `GET /me`, `PATCH /me` (nome);
- `POST /me/verify-password` (revalidação online);
- `POST` e `DELETE /me/avatar` (foto do operador);
- `GET /equipments` (lista somente leitura do formulário);
- `GET /records?mine=1&per_page=5&page=1` (dashboard);
- `GET /records?mine=1&per_page=20&page=N` (histórico paginado);
- `POST /records`, `POST /records/{id}/close` (abertura e encerramento);
- `POST /ocr/hour-meter` (OCR online do visor).

O cadastro da frota fica no painel: o app não chama
`PATCH /equipments/{id}`.

## Estrutura

```text
src/
  api.ts          cliente HTTP tipado e mensagens em português
  settings.ts     base da API (VITE_API_BASE_URL) e preferências locais
  types.ts        tipos do contrato da API e da fila
  queue.ts        fila offline em IndexedDB, por usuário
  sync.ts         envio sequencial, idempotente e tratamento de erros
  autoSync.ts     gatilhos de sincronização automática (online, foco, visibilidade e retry)
  updateCheck.ts  verificação de nova versão do service worker ao retomar o app
  dashboard.ts    fusão cache + pendentes, deduplicada por client_uuid
  history.ts      janela paginada do histórico, modo local e rótulos
  csv.ts          exportação com BOM e separador ;
  avatar.ts       compressão, cache e sincronização da foto
  profile.ts      validação e gravação do nome
  theme.ts        tema claro/escuro/sistema, preferência por aparelho
  logout.ts       fluxo único de confirmação e saída
  toast.ts        avisos temporários com ação opcional
  components/     Avatar.vue, MarcaOmr.vue, BotaoInstalar.vue, ContaInativaModal.vue, PerguntaAbastecimentoModal.vue, Toast.vue
  screens/        Login.vue, Dashboard.vue, NewRecord.vue, History.vue, Settings.vue
public/
  .htaccess       regras de MIME/cache do build em Apache/LiteSpeed
  assets/.htaccess cache imutável dos assets com hash
  icons/, brand/  ícones e logos do PWA
scripts/
  check-dist.mjs  validação automatizada do artefato em dist/
```

## Observações

- O PWA usa service worker com `autoUpdate`: o app confere se há uma versão
  nova ao abrir, ao voltar ao primeiro plano/foco, ao recuperar a conexão e a
  cada 30 minutos, recarregando quando o service worker novo é ativado. Um PWA
  instalado que estava aberto em segundo plano pode precisar ser fechado e
  reaberto uma vez depois do deploy para carregar essa verificação; confira
  também se `sw.js` e `index.html` chegam com `Cache-Control: no-cache`.
- Stack: Vue 3 (Composition API) + TypeScript, conferida por `vue-tsc`.
- Nome e foto exigem conexão; a fila offline é só de registros.
- O Histórico busca os registros do servidor sempre que a aba é acessada, ao
  tocar de novo nela, ao retomar o aplicativo e pelo botão Atualizar (desabilitado
  offline). Com conexão mostra 20 registros por vez e oferece Carregar mais de
  20 em 20, sem contar os pendentes locais; sem conexão ou quando a atualização
  falha, mostra todos os registros locais do aparelho com aviso e Tentar de
  novo. A reconciliação deixa o servidor vencer nos registros sincronizados e
  preserva as pendências locais.
- Registros pendentes são sincronizados automaticamente ao voltar a conexão,
  ao retomar o app em primeiro plano e periodicamente enquanto houver
  pendências; o botão Sincronizar continua disponível para tentar na hora.
- O tema pode ser claro, escuro ou seguir o sistema. A preferência é do
  aparelho, não da conta: sobrevive ao logout e à troca de operador.
- O menu do avatar reúne Perfil, tema e Sair; o Perfil mantém nome, foto e
  sincronização na mesma tela.
- A tela de login também oferece o ícone de instalação quando o navegador
  permite instalar o aplicativo. No campo de senha, o botão de olho alterna
  entre “Mostrar senha” e “Ocultar senha” sem apagar o que foi digitado.
- Ao sair, o app avisa sobre registros pendentes e mantém a fila no aparelho.
  Um pendente de outro operador fica oculto até o dono entrar de novo.
- Ao criar e ao encerrar um registro, o app exibe o modal obrigatório
  “Necessita de abastecimento?” com Sim, Não, Confirmar e Cancelar. Cancelar
  volta à tela sem criar nem encerrar; Sim mostra o campo de litros opcional e
  Não o oculta. As respostas da abertura e do encerramento são independentes,
  ficam guardadas na fila offline e são enviadas ao site. Publique primeiro a
  change do site que adiciona os campos à API (`campos-abastecimento-registros`)
  e depois este PWA.
- Se a API recusar a conta por estar desativada ou removida (401/403 de conta
  inativa ou não autenticada) ao criar um registro ou sincronizar, a rodada é
  interrompida e o app exibe o modal “Usuário não está mais ativo. Procure o
  administrador.” sobre a tela atual. Ao fechar o modal, a sessão e as
  credenciais locais são apagadas, o app volta ao login e os registros
  pendentes continuam preservados no aparelho, sem contar nova tentativa nem
  gravar erro genérico.
