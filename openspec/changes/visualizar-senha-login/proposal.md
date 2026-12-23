## Why

No login do PWA o campo de senha só aceita caracteres ocultos e não oferece
botão para visualizar a senha digitada. No celular isso aumenta erros de
digitação e tentativas de login, principalmente com senhas longas e teclado
virtual.

## What Changes

- Adicionar ao campo de senha do login um botão de alternar entre senha
  oculta (`type="password"`) e senha visível (`type="text"`), com ícone de olho
  aberto/fechado e rótulos acessíveis “Mostrar senha”/“Ocultar senha”.
- Manter o valor digitado ao alternar a visibilidade e preservar o envio do
  formulário, o login offline e o autocomplete de senha atual.
- Deixar o botão dentro da área do campo, com alvo de toque confortável no
  celular, sem alterar o layout dos demais campos.

## Capabilities

### New Capabilities

Nenhuma nova capability.

### Modified Capabilities

- `fleet-pwa`: o requisito de login passa a permitir visualizar e ocultar a
  senha digitada.

## Impact

- Afetados `src/screens/Login.vue` e `src/styles.css`.
- Sem novas dependências: Vue 3.5.47, TypeScript 5.9.3, Vite 8.4.2 e Vitest
  5.1.2 já cobrem a interação; os ícones são SVG inline, sem adicionar biblioteca
  de ícones.
- Sem mudança de contrato ou API do site.

## Fora de escopo

- Alterar autenticação, login offline, salvamento de credenciais ou política de
  senha.
- Mostrar senha em outros campos ou telas além do login.
- Persistir a preferência de visibilidade da senha entre aberturas do app.
- Adicionar biblioteca de ícones ou novos componentes de formulário.
