## Context

Ver `proposal.md — Why`. `src/screens/Login.vue` tem um campo de senha simples
com `type="password"`, sem controle de visibilidade. O app usa Vue 3.5.47 sem
biblioteca de ícones; o site irmão tem um `PasswordInput.vue` com ícones
Lucide, mas o PWA não depende de `lucide-vue-next`.

## Goals / Non-Goals

**Goals:**
- Alternar `type="password"`/`type="text"` mantendo o `v-model` da senha.
- Botão com ícone de olho aberto/fechado, rótulo acessível e alvo de toque
  confortável no celular.
- Não interferir no submit, no login offline ou no autocomplete.

**Non-Goals:**
- Criar componente global de senha ou adicionar biblioteca de ícones.
- Persistir a visibilidade escolhida.
- Alterar login, credenciais ou API.

## Decisions

### 1. Toggle inline no próprio formulário

Adicionar `senhaVisivel = ref(false)` em `Login.vue`. O input usa
`:type="senhaVisivel ? 'text' : 'password'"` e o botão, com `type="button"`,
alterna o estado. O botão tem `:aria-label`, `:title` e `:aria-pressed` com
“Mostrar senha”/“Ocultar senha”. Os ícones são SVG inline (olho aberto quando
oculta para mostrar; olho cortado quando visível para ocultar).

Usar um `<div class="campo">` com `<label for="login-senha">` em vez de envolver
o botão com `<label>`, para o clique no botão não ativar o input nem disparar
comportamento inesperado de label. O botão fica posicionado à direita dentro
de `.campo-senha`, com o input recebendo `padding-right` para não sobrepor o
texto.

Alternativa descartada: adicionar `lucide-vue-next` ao PWA. Seria uma nova
dependência só para dois ícones; SVG inline atende sem custo de bundle.

### 2. Estilos no CSS global

Adicionar estilos de `.campo > label` (alinhado ao visual de `.campo > span`),
`.campo-senha`, `.campo-senha input` e `.campo-senha button` em
`src/styles.css`, com botão de pelo menos 44 px de largura/altura, foco visível
e cor herdada do tema claro/escuro. O campo de senha mantém o mesmo espaçamento
dos demais.

## Risks / Trade-offs

- **Botão dentro de `<label>`** → evitar envolvendo o input em `<label>` e usar
  `label for="login-senha"`; o botão fica com `type="button"` para nunca
  submeter o formulário.
- **Texto sobreposto pelo ícone** → aplicar `padding-right` suficiente no input
  do campo de senha; o botão é absoluto dentro do wrapper.
- **Segurança ao manter senha visível** → o estado começa sempre oculto e não
  é persistido; o operador controla manualmente a exibição.
- **Sem teste de componente no PWA** → a suíte não tem `@vue/test-utils`; a
  lógica é uma alternância simples de atributo e a verificação automatizada é
  typecheck, testes existentes, build e inspeção dos rótulos no bundle.
- **Tema escuro** → botão e foco usam variáveis existentes (`--texto-suave`,
  `--borda`, `--acento`), mantendo contraste nos dois temas.

## Migration Plan

Alteração apenas de front-end no PWA. Publicar novo build do PWA; nenhum dado
ou migração é afetado. Rollback é reverter `Login.vue` e o CSS do campo.
