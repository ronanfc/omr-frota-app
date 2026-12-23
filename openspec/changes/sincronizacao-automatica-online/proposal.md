## Why

Operadores que cadastram registros sem internet precisam tocar no botão
Sincronizar depois que a conexão volta, mesmo o app já prevendo sincronização
automática ao recuperar a rede. Isso atrasa o envio da fila e deixa registros
pendentes no aparelho quando o operador acredita que já está online.

## What Changes

- Garantir que, ao voltar a conexão, os registros pendentes do usuário
  autenticado sejam enviados automaticamente, sem exigir toque no botão.
- Desacoplar o envio da fila da revalidação de senha/token: a sincronização
  não deve esperar a verificação de sessão terminar para começar quando já há
  token válido disponível.
- Quando a sessão tiver sido aberta offline sem token, sincronizar assim que o
  login/revalidação online devolver o token, sem ação manual adicional.
- Criar gatilhos de recuperação para situações em que o evento `online` não é
  entregue ao PWA (por exemplo, app em segundo plano ou Wi-Fi sem internet):
  retomada de visibilidade/foco do app e nova tentativa enquanto houver
  pendências e conexão disponível.
- Exibir o resultado da sincronização automática de forma discreta e manter
  contador, dashboard e histórico atualizados, sem duplicar envios caso mais
  de um gatilho dispare ao mesmo tempo.
- Manter o botão manual de sincronizar como alternativa e para tentar de novo
  após erro.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: o requisito de sincronização com o servidor passa a exigir
  envio automático confiável ao recuperar a conexão, incluindo os cenários de
  retomada do app e de sessão aberta offline sem token.

## Impact

- Afetados o `App.vue`, o fluxo de sincronização em `src/sync.ts`, a
  revalidação de sessão e os estados exibidos no dashboard/histórico.
- Não há novo contrato de API nem mudança no site; a API e o formato da fila
  existentes continuam os mesmos.
- Depende apenas das versões já presentes no `frota-app` (Vue 3.5.47, Vite
  8.4.2, Vitest 5.1.2 e Node 22), sem novas dependências.
- Requer testes automatizados do disparo por evento de conexão/retomada e
  validação manual em aparelho no fluxo offline → online.

## Fora de escopo

- Background Sync API do navegador e sincronização com o app fechado.
- Alterações no contrato ou na idempotência da API do site.
- Novos botões, telas ou mudanças visuais amplas no fluxo de sincronização.
- Migração de registros antigos ou mudança no formato da fila local.
