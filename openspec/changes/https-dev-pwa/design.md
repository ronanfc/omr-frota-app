## Context

Ver `proposal.md` — Why e o delta em `specs/fleet-pwa/spec.md`. Estado atual:

- `vite.config.ts` do PWA usa `server.host: '0.0.0.0'`, porta `5174`, sem HTTPS,
  e encaminha `/api` para `http://nginx`.
- O build sai em `../omr-site/public/frota` e é servido pelo Nginx em `/frota/`.
- `vite-plugin-pwa` não habilita service worker no servidor de desenvolvimento
  por padrão; a instalação é testada sobre o build.
- `apiBaseUrl()` já devolve caminho relativo `/api/v1`, então a mesma origem
  continua valendo em HTTPS.

## Goals / Non-Goals

**Goals:**

- Servidor de desenvolvimento do PWA por HTTPS, alcançável por Android e iPhone.
- Proxy `/api` validando o certificado do Nginx com a CA local.
- Roteiro claro de instalação do app no aparelho a partir do build.

**Non-Goals:**

- Habilitar service worker no servidor de desenvolvimento.
- Mudar telas, fila offline ou contrato da API.
- Publicar em loja ou distribuir o certificado automaticamente.

## Decisions

### 1. HTTPS no próprio Vite, com o certificado da raiz

O Vite monta `/certs` read-only e serve HTTPS na 5174. O aparelho acessa
`https://<ip>:5174/frota/` e o navegador trata a origem como segura. Colocar o
Vite atrás do Nginx exigiria encaminhar módulos e websocket de HMR e duplicaria
as regras de reescrita de base.

**Alternativa descartada:** proxy do Vite pelo Nginx. Mais peças móveis e HMR
frágil.

### 2. Proxy `/api` para `https://nginx` com a CA local

O destino do proxy passa a `https://nginx` e o container recebe
`NODE_EXTRA_CA_CERTS=/certs/omr-ca.crt`. A verificação de certificado continua
ativa; um certificado trocado ou inválido no Nginx passa a falhar de forma
visível em vez de ser aceito silenciosamente.

**Alternativa descartada:** `secure: false` no proxy. Simples, mas desliga a
validação e esconde erro de configuração.

### 3. Instalação testada pelo build, não pelo servidor de desenvolvimento

O `vite-plugin-pwa` não registra service worker em desenvolvimento. Portanto, o
teste de instalação usa o build publicado em `/frota/` pelo Nginx, acessado por
HTTPS. O servidor de desenvolvimento continua sendo usado para iterar na
interface, sem prometer instalação.

**Alternativa descartada:** habilitar `devOptions.enabled` para instalar a partir
do dev server. O service worker de desenvolvimento cacheia módulos não
versionados e cria falsos negativos ao depurar offline.

### 4. Endereço da API continua relativo

`apiBaseUrl()` permanece `/api/v1`. O app servido por HTTPS em `/frota/`
consome a API na mesma origem, sem CORS e sem domínio embutido no bundle, como
já exige o contexto do store.

**Alternativa descartada:** configurar URL absoluta da API. Quebraria a regra de
mesma origem e exigiria CORS.

### 5. Verificação automatizada mínima e teste manual no aparelho

Os testes Vitest existentes continuam cobrindo a base relativa da API e os
fluxos offline. A confirmação de contexto seguro, instalação e abertura em tela
cheia é manual, porque depende do navegador e do certificado do aparelho.

## Risks / Trade-offs

- **iPhone exige Safari e confiança total no perfil** → documentar instalação do
  perfil e o interruptor de confiança em Ajustes.
- **Android pode variar o caminho de instalação da CA** → documentar o caminho
  padrão do Android e citar que fabricantes mudam o menu.
- **Servidor de desenvolvimento exposto na LAN** → aceitável em rede doméstica;
  não usar em rede pública.
- **PWA já instalado por HTTP** → origem diferente; instalar de novo a partir do
  endereço HTTPS.
- **Certificado regenerado** → reiniciar `pwa` e reabrir o endereço no aparelho.

## Migration Plan

1. Montar `certs/` no serviço `pwa` e definir `NODE_EXTRA_CA_CERTS`.
2. Atualizar `vite.config.ts` e o `README.md`.
3. Recriar o container `pwa` e conferir `https://<ip>:5174/frota/`.
4. Gerar o build e testar a instalação em `https://<ip>/frota/`.
5. Rollback: reverter o `vite.config.ts` e o `README.md`; o proxy volta a
   `http://nginx` e o servidor a HTTP.
