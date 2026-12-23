## Why

O service worker e a instalação do PWA exigem contexto seguro. Hoje o servidor
de desenvolvimento do aplicativo roda em HTTP (`localhost:5174`, publicado
apenas em `127.0.0.1`), então o operador não consegue instalar nem testar o app
no Android ou no iPhone pela rede local. O build servido pelo Nginx também só é
testável no aparelho depois de publicado em `/frota/`.

## What Changes

- Servir o servidor de desenvolvimento do PWA por HTTPS, com o certificado de
  desenvolvimento compartilhado e sem bloquear a rede local.
- Encaminhar o proxy `/api` para o Nginx por HTTPS, confiando na CA local via
  `NODE_EXTRA_CA_CERTS`, sem desabilitar a verificação de certificado.
- Documentar no `README.md` como acessar `https://<ip>:5174/frota/` em
  desenvolvimento e `https://<ip>/frota/` com o build publicado, incluindo a
  instalação da CA local e a instalação do app no Android e no iPhone.
- Adicionar à capacidade `fleet-pwa` o requisito de contexto seguro na rede
  local, com cenários de instalação em Android e iPhone e de recusa sob HTTP.

## Capabilities

### New Capabilities

- nenhuma. O aplicativo já é especificado por `fleet-pwa`.

### Modified Capabilities

- `fleet-pwa`: o requisito de instalação passa a declarar explicitamente o
  contexto seguro (HTTPS) e a instalação no iPhone, além do Android.

## Impact

- **Desenvolvimento**: `frota-app/vite.config.ts` passa a usar HTTPS e a
  depender do certificado gerado na raiz.
- **Proxy**: o encaminhamento `/api` passa a apontar para `https://nginx` com
  validação de certificado feita pela CA local.
- **Aparelhos**: instalar e testar o PWA passa a exigir a CA local confiável no
  Android ou no iPhone.
- **Documentação**: `frota-app/README.md` ganha o roteiro de acesso e
  instalação no celular.
- **Testes**: cenários de contexto seguro documentados no delta de `fleet-pwa`;
  a verificação é manual no aparelho.

## Fora de escopo

- Publicação em loja de aplicativos, notificações push e assinatura digital.
- Mudança de contrato da API, da fila offline ou das telas do aplicativo.
- Certificado público ou deploy em produção.
- Automatizar a instalação da CA ou do PWA nos aparelhos.
