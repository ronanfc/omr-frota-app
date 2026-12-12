## Why

O aplicativo só oferece o tema escuro e o avatar do cabeçalho abre os ajustes diretamente, sem um menu de perfil. O operador de campo também não tem como escolher o tema conforme a luz do ambiente, e a instalação só é oferecida depois do login, quando o primeiro contato com o app é justamente a tela de entrada. A marca aparece como texto "OMR", sem a identidade visual da construtora.

## What Changes

- O avatar do cabeçalho passa a abrir um menu com **Perfil**, seletor de tema e **Sair**. O item Perfil abre a tela hoje chamada Ajustes, renomeada para Perfil; o Sair continua também dentro dessa tela, usando um único fluxo de confirmação e encerramento de sessão.
- O app ganha três modos de tema: **claro**, **escuro** e **sistema**. O padrão é sistema, a escolha é por aparelho, sobrevive ao logout e é aplicada antes do primeiro paint, sem piscar o tema errado.
- O tema claro usa fundo off-white e superfícies brancas; o escuro mantém a base atual. A paleta de acento passa a usar o vermelho real da marca (`#d51918`), com tokens semânticos para texto, bordas, superfícies e estados.
- A marca no cabeçalho, no login e na tela de carregamento passa a usar o lockup completo da OMR — símbolo, OMR e CONSTRUÇÕES — seguido da palavra **Frota**, ao lado, a partir das imagens em alta resolução da pasta `brand`: variante escura no tema claro e variante clara no tema escuro.
- A tela de login passa a mostrar o ícone de instalação ao lado do botão Entrar quando o navegador oferecer a instalação. O botão do cabeçalho autenticado continua.
- O aviso de "Carregando…" também recebe a marca, para não ser o único lugar com a identidade antiga.
- O dashboard troca o selo de pendências por um botão vermelho "Sincronizar N registros", que dispara a mesma sincronização da fila; sem pendentes, mantém "Tudo sincronizado".
- O formulário de Novo registro ganha Cancelar ao lado de Salvar, descartando o preenchimento e voltando ao início.
- O botão Atualizar do dashboard passa a consultar o servidor com um indicador animado de carregamento visível.
- Os avisos de sucesso, informação e resultado de sincronização passam a aparecer como toast temporário, com fechamento manual e ação opcional, como "Ver no início" depois de salvar um registro.
- A preferência de tema, o menu e a marca são resolvidos no cliente; nenhuma chamada nova à API é necessária.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `fleet-pwa`: a instalação passa a ser oferecida também na tela de login; entram os requisitos de menu do operador e de tema claro, escuro e sistema.

## Impact

- **Telas e componentes:** `src/App.vue`, `src/screens/Login.vue`, `src/screens/Dashboard.vue`, `src/screens/NewRecord.vue`, `src/screens/Settings.vue`, novos `src/components/MarcaOmr.vue`, `src/components/BotaoInstalar.vue` e `src/components/Toast.vue`.
- **Estilos:** `src/styles.css` ganha tokens de tema claro/escuro e os ajustes de layout do menu, da marca, do botão de instalação, do botão de sincronização, do toast e do spinner de atualização.
- **Tema e avisos:** novos módulos `src/theme.ts` e `src/toast.ts`, leitura antecipada do tema no `index.html` e atualização do `meta theme-color` e de `color-scheme`.
- **PWA:** o manifesto continua com cores de marca estáticas para o splash; o tema da interface é dinâmico em tempo de execução, e os ícones instaláveis passam a mostrar somente a marca, sem o texto.
- **Testes:** novos testes de unidade para resolução e persistência do tema, fluxo compartilhado de saída, rótulo de sincronização e toast, além da verificação manual de instalação no Chrome Android.
- **Contrato e dependências:** sem mudança de API, sem novo endpoint e sem dependência nova.
- **Fora de escopo:** alterar a API, o painel do site, o cadastro de equipamentos, a fila offline, os registros, a logo oficial do site ou o manifesto além do necessário para o splash; loja de aplicativos e instalação automática sem confirmação do navegador também ficam fora.

## Fora de escopo

- Mudanças de contrato em `/api/v1` ou no store do site.
- Reformular a tela de Perfil além do necessário para o menu e o tema.
- Criar uma variante oficial nova da logo no site; o app deriva o símbolo a partir da marca existente e mantém o vermelho `#d51918`.
- Instalação silenciosa, loja de aplicativos ou prompts artificiais de instalação.
- Alterar a fila offline, o dashboard, o histórico ou a exportação CSV.
