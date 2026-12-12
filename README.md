# OMR Frota — PWA de campo

Aplicativo instalável para o operador lançar o dia da frota pelo celular. Grava
no aparelho antes de qualquer contato com o servidor, envia a fila quando a
conexão volta e mantém o dashboard com os últimos cinco registros da conta.

## Como rodar

O app é orquestrado pelo Compose da raiz `/home/ronan/omr`, junto do site:

```bash
cd /home/ronan/omr
docker compose up -d pwa
docker compose exec -T pwa npm install
bash bin/restaurar-permissoes.sh
```

Desenvolvimento em <http://localhost:5174/frota/>. Em produção, o app é servido
pelo Nginx em <http://omrconstrutora.localhost:8001/frota/>. A API é sempre a da
própria origem (`/api/v1`): o endereço do servidor é configuração do sistema
(deploy), não um campo da tela. No servidor de desenvolvimento, o Vite faz proxy
de `/api` para o serviço `nginx`.

## Testes, tipos e build

```bash
docker compose exec -T pwa npm test
docker compose exec -T pwa npm run typecheck
docker compose exec -T pwa npm run build
```

O build sai em `../omr-site/public/frota/` e é servido pelo Nginx
existente em `/frota/`.

## Instalar no Android

1. Abra `https://<host>/frota/` no Chrome do celular.
2. Use o ícone de instalação da barra de endereço ou o botão discreto no canto
   superior direito do app; também é possível usar *Adicionar à tela inicial*.
3. Entre com a conta de operador cadastrada pelo administrador no painel.

A câmera exige HTTPS (ou `localhost`). Em rede interna de desenvolvimento, use
HTTPS ou teste a foto apenas em `localhost`.

## Contrato com o site

O app consome a API versionada em `/api/v1` definida no store
`../omr-site/openspec/`:

- `POST /login`, `POST /logout`, `GET /me`, `PATCH /me` (nome);
- `POST` e `DELETE /me/avatar` (foto do operador);
- `GET /equipments` (lista somente leitura do formulário);
- `GET /records?mine=1&per_page=5` (dashboard);
- `POST /records` (lançamento idempotente por `client_uuid`).

O cadastro da frota fica no painel: o app não chama
`PATCH /equipments/{id}`.

## Estrutura

```
src/
  api.ts          cliente HTTP tipado e mensagens em português
  types.ts        tipos do contrato da API e da fila
  queue.ts        fila offline em IndexedDB, por usuário
  sync.ts         envio sequencial e retomada ao voltar a rede
  dashboard.ts    fusão cache + pendentes, deduplicada por client_uuid
  csv.ts          exportação com BOM e separador ;
  avatar.ts       compressão, cache e sincronização da foto
  profile.ts      validação e gravação do nome
  theme.ts        tema claro/escuro/sistema, preferência por aparelho
  logout.ts       fluxo único de confirmação e saída
  toast.ts        avisos temporários com ação opcional
  components/     Avatar.vue, MarcaOmr.vue, BotaoInstalar.vue, Toast.vue
  screens/        Login.vue, Dashboard.vue, NewRecord.vue, History.vue, Settings.vue
```

## Observações

- Stack: Vue 3 (Composition API) + TypeScript, conferida por `vue-tsc`.
- Nome e foto exigem conexão; a fila offline é só de registros.
- O tema pode ser claro, escuro ou seguir o sistema. A preferência é do
  aparelho, não da conta: sobrevive ao logout e à troca de operador.
- O menu do avatar reúne Perfil, tema e Sair; o Perfil mantém nome, foto e
  sincronização na mesma tela.
- A tela de login também oferece o ícone de instalação quando o navegador
  permite instalar o aplicativo.
- Ao sair, o app avisa sobre registros pendentes e mantém a fila no aparelho.
  Um pendente de outro operador fica oculto até o dono entrar de novo.
