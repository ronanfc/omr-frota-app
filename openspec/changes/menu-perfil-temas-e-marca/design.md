## Context

Ver `proposal.md` para a motivação e `specs/fleet-pwa/spec.md` para o contrato de comportamento.

O estado atual que condiciona o desenho:

- `src/styles.css` tem uma única paleta fixa, com `color-scheme: dark` e vários literais de cor fora dos tokens (topo, abas, foco, chips e estados).
- O avatar em `src/App.vue` abre `src/screens/Settings.vue` diretamente. A tela já concentra perfil, foto, sincronização e saída.
- O estado de instalação (`instalavel` e `instalar()`) e os listeners de `beforeinstallprompt` vivem no `App.vue`; o `Login` é renderizado sem essas informações.
- `index.html` e `vite.config.ts` fixam a cor de tema do PWA. O manifesto não tem como acompanhar o tema escolhido em tempo de execução.
- A marca oficial do site está em `../omr-site/public/brand/`: o PNG e o ícone do PWA usam o vermelho `#d51918`; o SVG tem `#E8231E` e a variante escura tem um fundo `#1A1A1A` embutido.
- A pilha não muda: Vue 3.5.47, TypeScript 5.9.3, Vite 8.4.2, `vite-plugin-pwa` 2.0.0, `idb` 8.0.4 e Vitest 5.1.2. Nenhuma dependência nova é necessária.

## Goals / Non-Goals

**Goals:**

- Resolver o tema antes do primeiro paint e manter um único estado de verdade entre menu, CSS, `color-scheme` e cor da barra do navegador.
- Levar todos os literais de cor para tokens semânticos, para que os dois temas sejam completos e não apenas uma inversão parcial.
- Reutilizar a marca existente em um componente único, sem duplicar o desenho em arquivos de imagem por tema.
- Manter o estado de instalação em um único dono e exibir o mesmo convite no cabeçalho e no login.
- Fazer o Sair do menu e o Sair da tela de perfil compartilharem a mesma regra, inclusive o aviso de pendências.

**Non-Goals:**

- Criar uma nova versão oficial da logo no site ou corrigir a divergência de vermelho entre o SVG e o PNG do site.
- Alterar o manifesto para ter splash dinâmico.
- Adicionar biblioteca de ícones, de tema ou de componentes.
- Testar o evento nativo de instalação em Vitest ou emulá-lo em `node`.

## Decisions

### Tema persistido em `localStorage`, com resolução antecipada

O modo escolhido (`claro`, `escuro` ou `sistema`) fica em `localStorage`, em uma chave própria do app. A escolha é do aparelho, não da conta, então não entra no `clearSession` nem no IndexedDB de sessão.

Por que não IndexedDB: a leitura é assíncrona e o app abriria no tema padrão antes de trocar, produzindo o "flash" que o requisito proíbe. O IndexedDB continua sendo o lugar certo para a fila e os Blobs; `localStorage` aqui é justificado pelo tamanho ínfimo e pela necessidade de leitura síncrona. O contexto do projeto proíbe `localStorage` para a fila por causa do orçamento de ~5 MB, não por uma proibição geral.

Um script pequeno no `<head>` do `index.html` lê a preferência, resolve `sistema` com `matchMedia('(prefers-color-scheme: dark)')`, grava `data-theme` no `<html>` e atualiza `color-scheme` antes do CSS da aplicação. Se a leitura falhar ou a chave estiver inválida, o fallback é `sistema`. O módulo de tema em `src/` repete a resolução para a aplicação em execução, escuta mudanças do `prefers-color-scheme` quando o modo é `sistema` e remove o listener no unmount.

Alternativas descartadas: guardar apenas o tema resolvido (não acompanharia mudanças do sistema); usar só `@media (prefers-color-scheme)` (não permitiria escolha explícita); ler o IndexedDB antes do paint (assíncrono).

### Tokens semânticos, dois blocos de tema

O CSS passa a ter um bloco base e um bloco por tema aplicado, com `data-theme="light"` e `data-theme="dark"` no `<html>`. O tema claro usa off-white `#f6f7f9`, superfícies brancas e tinta `#1e1d22`; o escuro mantém a base naval atual, alinhada ao ícone do PWA.

O acento usa o vermelho real da marca, `#d51918`. Como esse vermelho sobre a base escura fica abaixo de 4,5:1 para texto pequeno, existem tokens separados:

- `--acento` para preenchimento (botão primário, com texto branco);
- `--acento-forte` para hover;
- `--acento-texto` para links e rótulos, mais claro no escuro e mais fechado no claro;
- `--acento-suave` para fundos de seleção e foco.

O mesmo tratamento vale para os estados: `ok`, `pendente` e `erro` ganham tokens de fundo e de texto sobre fundo, em vez dos literais `#f6dfae`, `#b8f0d3`, `#ffdada` e `#c9f5df` espalhados hoje. `color-scheme` acompanha o tema resolvido para inputs, autofill e scrollbar nativos.

Alternativa descartada: inverter as cores atuais com `filter` ou trocar só `--fundo`/`--texto`. Isso deixaria topo, abas, chips e foco com a cor errada e quebraria contraste.

### Marca como componente inline, não como imagem por tema

`MarcaOmr.vue` usa o lockup real da marca em duas imagens de alta resolução fornecidas na pasta `brand`: `omr-logo-escura.png`, com o preto original sobre fundo transparente, usada no tema claro; e `omr-logo-clara.png`, com o wordmark e o quadrado interno claros, usada no tema escuro. As imagens são recortadas no conteúdo e reduzidas para 900 px de largura; os arquivos originais ficam em `brand/originais/`. O componente alterna entre elas por `html[data-theme='dark']`, sem depender do tema do sistema nem de JavaScript extra.

Por que não usar os SVGs do site: o `omr-logo-dark.svg` tem um retângulo `#1A1A1A` embutido, que apareceria como uma plaquinha sobre o fundo do app; o `omr-logo.svg` aproxima o wordmark com Arial, diferente do desenho real. O PNG oficial tem canal alfa (fundo transparente), então serve como fonte fiel e permite gerar a variante escura sem perder as bordas.

O lockup real inclui "OMR" e "CONSTRUÇÕES"; o texto "Frota" permanece como rótulo do produto ao lado do lockup em todas as telas, inclusive no login, que ficou mais equilibrado assim. No cabeçalho o lockup usa 32 px de altura e, no login/carregamento, 52 px. O conjunto recebe o nome acessível "OMR Construções — Frota", para que o wordmark não dependa de leitura visual.

Os ícones instaláveis (`favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` e `icon-512.png`) usam somente a marca de `omr-logo-escura.png`, centralizada sobre fundo branco com cantos arredondados, sem o texto "OMR CONSTRUÇÕES". O recorte deixa uma margem de segurança para o ícone maskable do Android.

### Menu como popover no próprio cabeçalho

O menu é um popover ancorado no avatar, renderizado dentro do `App.vue`, com estado local `menuAberto`. Ele não é modal: clicar fora, pressionar Escape ou escolher Perfil/Sair fecha; o foco volta ao avatar. O avatar expõe `aria-haspopup="menu"` e `aria-expanded`, e o seletor de tema é um grupo de três botões com o modo atual marcado. O cabeçalho mantém o estado da rede como um ponto colorido seguido do texto "Online" ou "Offline".

O item Perfil abre a tela existente, com o título renomeado para "Perfil" e a Sincronização mantida dentro. O Sair do menu e o da tela chamam a mesma função compartilhada de confirmação e encerramento, que concentra a mensagem de pendências, o `logout()` quando online, o `clearSession` e a limpeza do token. O `App.vue` continua responsável por zerar a sessão na interface; a tela de perfil apenas emite o evento depois que o fluxo compartilhado termina.

Abrir o Perfil empilha um estado de histórico (`history.pushState`) e o Voltar da tela usa `history.back()` quando esse estado existe. O evento `popstate` troca para a tela inicial, de modo que o botão Voltar e o voltar do navegador/Android saiam do Perfil para o Início, sem cair no login. Sem estado de histórico, o Voltar apenas muda a tela localmente.

Alternativas descartadas: duplicar a lógica de saída nos dois botões (divergência de mensagem e de tratamento de 401); usar um menu modal com focus trap (peso desnecessário para um popover de três ações).

### Instalação com um único dono do estado

O `App.vue` continua dono de `instalavel`, da leitura de `window.__installPrompt` e da função que chama `prompt.prompt()`. O `Login` recebe `installable` por prop e emite `install`; não registra listener próprio, para não duplicar o evento nem manter dois estados divergentes.

`BotaoInstalar.vue` encapsula o SVG que hoje está inline no cabeçalho e recebe tamanho/variante: discreto no cabeçalho, 48×48 ao lado do Entrar. O botão é `type="button"` para não submeter o formulário, tem `aria-label` e só é renderizado quando há prompt. Quando o convite é consumido, o comportamento atual é esconder o botão; se o Chrome voltar a oferecer a instalação, o listener existente o mostra de novo.

Alternativa descartada: composable singleton de instalação. Funcionaria, mas adiciona estado global e ordem de inicialização para um recurso que já tem um dono natural no topo da árvore.

### Sincronização visível no dashboard

O dashboard deixa de mostrar o selo de pendências e passa a mostrar um botão compacto no mesmo lugar do status: quando há pendentes, ele usa o vermelho de marca e o texto "Sincronizar N registros"; quando não há, mantém "Tudo sincronizado". O dashboard recebe `syncing` do `App.vue`, emite `sync` e usa a mesma função de sincronização da tela de perfil, sem duplicar a fila. Sem conexão, o botão fica desabilitado para não prometer uma ação impossível.

O texto é gerado por uma função pura em `dashboard.ts`, testável com singular, plural e estado de envio. O botão é compacto porque vive dentro do bloco de saudação, ao lado do nome do operador, e não deve competir com o botão principal de Novo registro.

### Avisos como toast com ação opcional

Os avisos de sucesso e informação saem das faixas fixas e passam a usar um estado compartilhado em `src/toast.ts`, renderizado por `Toast.vue` no topo da árvore do `App.vue`. O toast aparece na parte inferior, acima da barra de abas, com `role="status"` ou `alert`, fecha sozinho em alguns segundos e oferece um botão de fechar. Quando o aviso tem continuação, ele carrega uma ação opcional; é o caso de "Ver no início" depois de salvar um registro, que fecha o toast e troca a tela.

A duração é controlada por um único temporizador e uma nova mensagem substitui a anterior, evitando empilhamento. Erros de validação continuam inline porque precisam permanecer junto do campo até a correção; o resultado de sincronização usa o toast porque é transitório. O estado do toast é independente de sessão e de tema, então funciona também na tela de login.

### Cancelar no lançamento e atualização com indicador

O formulário de Novo registro passa a ter uma linha de ações com Cancelar (secundário) e Salvar (primário). Cancelar reaplica o estado inicial do formulário, limpa a foto e emite `goHome`, sem tocar na fila; durante o salvamento, os dois botões ficam desabilitados. O botão Salvar continua ocupando o espaço restante da linha.

No dashboard, Atualizar deixa de ser uma atualização silenciosa: chama `carregar()` sem esconder o estado de carregamento e mostra um spinner CSS ao lado de "Atualizando…". A lista anterior permanece renderizada porque só o estado `carregando` muda; em sucesso, o cache e a lista são substituídos; em falha, o erro aparece e a lista fica. O spinner usa `currentColor`/tokens e respeita `prefers-reduced-motion`, sem depender de um GIF externo.

### PWA: manifesto estático, barra dinâmica

O `theme_color` e o `background_color` do manifesto continuam com a cor de marca para o splash. O `meta theme-color` do documento é atualizado em tempo de execução para acompanhar o tema resolvido. O manifesto não aceita media query nem tema escolhido pelo usuário, então o splash pode ser escuro mesmo em aparelho claro; é um compromisso aceito para manter a marca e não duplicar manifestos.

## Risks / Trade-offs

- **[Flash de tema errado se o script de boot falhar]** → o fallback é `sistema`, e o CSS base também assume `sistema`; a preferência inválida é ignorada sem erro visível.
- **[`localStorage` indisponível ou bloqueado]** → leitura e gravação ficam em `try/catch`; o app abre em `sistema` e continua funcionando. O requisito de preferência indisponível cobre isso.
- **[Tokenização incompleta]** → os literais de cor atuais serão auditados e trocados por tokens; a verificação manual percorre login, dashboard, novo registro, histórico, ajustes e mensagens nos dois temas.
- **[Contraste do vermelho da marca]** → `--acento-texto` separado do preenchimento e verificação de contraste AA; o vermelho cheio não é usado como texto pequeno no escuro.
- **[Menu cobrindo ações ou estourando a tela]** → largura limitada pela viewport, alinhamento à direita do avatar, `z-index` acima do topo e teste em 320 px de largura.
- **[Divergência entre a logo do app e a marca do site]** → o componente usa o símbolo e o vermelho do PNG/ícone (`#d51918`); a unificação dos arquivos oficiais do site fica como assunto separado, registrado no "Fora de escopo".
- **[Duas regras de saída]** → a lógica fica em uma função compartilhada; os dois botões só disparam o mesmo fluxo.
- **[Evento de instalação não testável em `node`]** → testes automatizados cobrem tema e o texto/fluxo de saída; a instalação é verificada manualmente no Chrome Android e no Chrome desktop.
- **[Service worker antigo após deploy]** → o `registerType: 'autoUpdate'` já existente atualiza o app; a verificação manual inclui recarregar após a atualização.

## Migration Plan

Não há migração de dados nem de API. Usuários existentes não têm preferência de tema salva e passam a abrir em `sistema`; quem já usava o app verá o tema claro apenas se o aparelho estiver claro.

A entrega é um build estático no caminho público já existente. O rollback é reverter o build; a chave de tema no `localStorage` é inofensiva e não afeta a fila nem a sessão.

Verificação: `npm test`, `npm run typecheck` e `npm run build` pelo serviço `pwa` do Compose; depois, abrir o login, alternar os três modos, recarregar, sair e entrar de novo, e testar o convite de instalação no Chrome Android.
