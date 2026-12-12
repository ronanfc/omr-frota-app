## MODIFIED Requirements

### Requirement: Aplicativo instalável

O aplicativo SHALL ser publicado em `/frota/` da mesma instância do site, com manifesto e service worker, e SHALL poder ser instalado na tela inicial do Android sem loja de aplicativos. O aplicativo SHALL atender aos critérios de instalabilidade do navegador — manifesto servido como `application/manifest+json`, ícones de 192 px e 512 px, service worker e mesma origem — para que o ícone de instalação apareça na barra de endereço, e SHALL exibir um botão discreto de instalação quando o navegador oferecer a instalação, tanto no canto superior direito do cabeçalho autenticado quanto na tela de login, ao lado do botão Entrar.

#### Scenario: Instalação pelo navegador
- **WHEN** o operador abre `/frota/` no Chrome do Android
- **THEN** o navegador oferece instalar o aplicativo e ele abre em tela cheia com ícone próprio

#### Scenario: Ícone de instalação na barra de endereço
- **WHEN** o aplicativo é aberto em contexto seguro e atende aos critérios do manifesto
- **THEN** o Chrome exibe o ícone de instalação na barra de endereço, sem precisar de ação do operador

#### Scenario: Botão discreto no cabeçalho
- **WHEN** o navegador oferece a instalação e o operador está autenticado
- **THEN** o cabeçalho mostra um botão discreto de instalar que abre a confirmação do navegador e desaparece depois da instalação

#### Scenario: Instalação oferecida no login
- **WHEN** o navegador oferece a instalação e o operador está na tela de login
- **THEN** a tela mostra um ícone de instalação ao lado do botão Entrar, sem submeter o formulário quando acionado, e o ícone desaparece depois de instalar ou de o convite ser dispensado

#### Scenario: Login sem instalação disponível
- **WHEN** o navegador não oferece instalação e o operador está na tela de login
- **THEN** o ícone de instalação não aparece e o botão Entrar ocupa a largura disponível, sem espaço vazio reservado para o ícone

#### Scenario: Navegador sem instalação disponível
- **WHEN** o navegador não oferece instalação (por exemplo, já instalado ou sem suporte)
- **THEN** o botão de instalar não aparece no cabeçalho nem no login e o restante das telas permanece inalterado

#### Scenario: Endereço padrão é a própria origem
- **WHEN** o aplicativo roda a partir de `/frota/` no mesmo servidor do site
- **THEN** a API é usada na própria origem (`/api/v1`), sem endereço fixo embutido no código e sem campo de endereço na tela

## ADDED Requirements

### Requirement: Tema da interface

O aplicativo SHALL oferecer os modos de tema `claro`, `escuro` e `sistema`, com `sistema` como padrão. No modo `sistema`, o tema aplicado SHALL seguir a preferência `prefers-color-scheme` do aparelho e SHALL mudar sem recarregar a página quando essa preferência mudar. A escolha SHALL ser feita com o tema aplicado imediatamente e SHALL ser persistida por aparelho, não por conta, sobrevivendo ao logout, à troca de operador, ao 401 e à reabertura do aplicativo. O tema resolvido MUST ser aplicado antes do primeiro paint, sem exibir um tema diferente do escolhido durante a abertura. O aplicativo SHALL atualizar `color-scheme` e a cor da barra do navegador para acompanhar o tema aplicado. O tema claro SHALL usar fundo claro e superfícies claras; o tema escuro SHALL manter a base escura da marca. Textos e controles nos dois temas MUST atender ao contraste mínimo de WCAG AA para texto normal.

#### Scenario: Primeira abertura sem preferência salva
- **WHEN** o operador abre o aplicativo pela primeira vez em um aparelho com o sistema em modo escuro
- **THEN** o aplicativo abre diretamente no tema escuro, sem passar por um tema intermediário

#### Scenario: Primeira abertura com sistema claro
- **WHEN** o operador abre o aplicativo pela primeira vez em um aparelho com o sistema em modo claro
- **THEN** o aplicativo abre diretamente no tema claro, com fundo off-white

#### Scenario: Escolha explícita do tema escuro
- **WHEN** o operador escolhe o tema escuro no menu
- **THEN** o tema muda imediatamente, a escolha é gravada no aparelho e continua valendo depois de fechar e reabrir o aplicativo

#### Scenario: Escolha explícita do tema claro
- **WHEN** o operador escolhe o tema claro no menu
- **THEN** o tema muda imediatamente e a escolha continua valendo depois de fechar e reabrir o aplicativo

#### Scenario: Troca para o modo sistema
- **WHEN** o operador escolhe o modo sistema estando em um tema explícito
- **THEN** o aplicativo passa a seguir a preferência do aparelho e acompanha mudanças dessa preferência sem recarregar

#### Scenario: Tema sobrevive ao logout
- **WHEN** o operador sai da conta ou recebe 401
- **THEN** o tema escolhido permanece aplicado e não é apagado com os dados da sessão

#### Scenario: Login e carregamento seguem o tema
- **WHEN** o aplicativo é aberto sem sessão ou está carregando
- **THEN** a tela de login e a tela de carregamento usam o mesmo tema resolvido da aplicação

#### Scenario: Preferência indisponível não quebra a abertura
- **WHEN** a preferência de tema não pode ser lida ou gravada no aparelho
- **THEN** o aplicativo abre no modo sistema e continua funcionando, sem impedir o login nem a navegação

#### Scenario: Contraste nos dois temas
- **WHEN** o operador percorre textos e controles nos temas claro e escuro
- **THEN** o texto normal e os controles mantêm contraste mínimo de WCAG AA

### Requirement: Menu do operador

O aplicativo SHALL abrir um menu a partir do avatar do cabeçalho quando houver sessão, contendo o item Perfil, o seletor de tema e o item Sair. O item Perfil SHALL abrir a tela de perfil do operador, com nome, foto e sincronização. O seletor de tema SHALL indicar o modo atual entre claro, escuro e sistema. O item Sair MUST usar o mesmo fluxo de confirmação e encerramento de sessão do botão Sair da tela de perfil, incluindo o aviso sobre registros pendentes. O menu SHALL fechar ao clicar fora, ao pressionar Escape e depois de escolher Perfil ou Sair, devolvendo o foco ao avatar, e SHALL ser operável por teclado com os estados de expansão expostos a tecnologias assistivas. O botão Voltar da tela de perfil, e o voltar do navegador enquanto essa tela estiver aberta, SHALL levar à tela inicial com a sessão mantida, nunca à tela de login. O menu SHALL NOT aparecer sem sessão.

#### Scenario: Abrir menu pelo avatar
- **WHEN** o operador autenticado toca no avatar do cabeçalho
- **THEN** o menu aparece ancorado no avatar, com Perfil, seletor de tema e Sair

#### Scenario: Perfil abre a tela de perfil
- **WHEN** o operador escolhe Perfil no menu
- **THEN** o aplicativo abre a tela de perfil com nome, foto e sincronização, e o menu fecha

#### Scenario: Modo de tema atual indicado
- **WHEN** o menu é aberto em modo sistema, mesmo que o tema aplicado seja escuro
- **THEN** o seletor marca o modo sistema, não o tema resolvido

#### Scenario: Mudança de tema pelo menu
- **WHEN** o operador escolhe claro, escuro ou sistema no seletor
- **THEN** o tema é aplicado imediatamente e o seletor passa a indicar a escolha

#### Scenario: Sair pelo menu com pendências
- **WHEN** o operador escolhe Sair no menu com registros pendentes
- **THEN** o aplicativo mostra o mesmo aviso sobre registros que ficam no aparelho e, se confirmado, encerra a sessão

#### Scenario: Sair pela tela de perfil
- **WHEN** o operador escolhe Sair dentro da tela de perfil
- **THEN** o aplicativo usa o mesmo fluxo de confirmação e encerramento de sessão do menu

#### Scenario: Voltar do perfil vai ao início
- **WHEN** o operador está na tela de perfil e escolhe Voltar ou usa o voltar do navegador
- **THEN** o aplicativo volta para a tela inicial, com a sessão mantida, em vez de cair na tela de login

#### Scenario: Fechar menu sem escolher
- **WHEN** o operador clica fora do menu ou pressiona Escape
- **THEN** o menu fecha e o foco volta ao avatar

#### Scenario: Navegação por teclado
- **WHEN** o operador abre o menu pelo teclado e percorre os itens
- **THEN** os itens recebem foco na ordem visual, o estado expandido é anunciado e a ativação funciona com Enter ou Espaço

#### Scenario: Sem sessão não há menu
- **WHEN** o operador está na tela de login ou acabou de sair
- **THEN** o avatar e o menu do operador não aparecem

### Requirement: Sincronização pelo dashboard

Enquanto houver registros pendentes do operador autenticado, o dashboard SHALL exibir, no lugar do texto "Tudo sincronizado", um botão de sincronização em vermelho com o texto "Sincronizar N registros", usando singular para um registro e plural para vários. O botão SHALL disparar a mesma sincronização da fila usada pelo restante do aplicativo e SHALL ficar desabilitado sem conexão ou enquanto o envio estiver em andamento. Sem registros pendentes, o dashboard SHALL voltar a exibir "Tudo sincronizado" e SHALL NOT mostrar o botão.

#### Scenario: Dashboard com pendentes
- **WHEN** o operador tem três registros pendentes no aparelho
- **THEN** o dashboard mostra o botão vermelho "Sincronizar 3 registros" no lugar de "Tudo sincronizado"

#### Scenario: Dashboard com um pendente
- **WHEN** o operador tem um registro pendente no aparelho
- **THEN** o dashboard mostra o botão vermelho "Sincronizar 1 registro"

#### Scenario: Sincronização pelo dashboard
- **WHEN** o operador toca no botão de sincronização do dashboard com conexão
- **THEN** a fila é enviada, o botão indica o envio em andamento e, ao terminar sem pendentes, o dashboard volta a mostrar "Tudo sincronizado"

#### Scenario: Falha mantém o botão
- **WHEN** o envio pelo dashboard falha e ainda restam registros pendentes
- **THEN** o dashboard mantém o botão de sincronização com a quantidade restante

#### Scenario: Dashboard sem conexão
- **WHEN** o operador está sem conexão e tem registros pendentes
- **THEN** o botão de sincronização aparece desabilitado e os registros continuam guardados

### Requirement: Avisos transitórios

Os avisos de sucesso, de informação e o resultado de sincronização SHALL aparecer como um toast flutuante por tempo limitado e desaparecer automaticamente, sem bloquear a interação com a tela. O toast SHALL poder ser fechado antes do tempo e SHALL oferecer uma ação opcional quando o aviso tiver continuação, como "Ver no início" depois de salvar um registro. Erros de validação e de formulário SHALL permanecer visíveis no contexto até serem corrigidos, em vez de desaparecerem sozinhos.

#### Scenario: Aviso de sincronização
- **WHEN** o operador sincroniza a fila e o resultado é exibido
- **THEN** o resultado aparece como toast, some depois de alguns segundos e não exige que o operador feche a mensagem

#### Scenario: Aviso de perfil
- **WHEN** o operador salva o nome ou atualiza a foto
- **THEN** a confirmação aparece como toast por tempo limitado

#### Scenario: Aviso de registro salvo com ação
- **WHEN** o operador salva um registro
- **THEN** o toast mostra a confirmação com a ação "Ver no início", que leva ao dashboard e fecha o aviso

#### Scenario: Fechar o toast antes do tempo
- **WHEN** o operador toca no fechamento do toast
- **THEN** o aviso some imediatamente

#### Scenario: Erro de formulário permanece
- **WHEN** o operador tenta salvar um formulário com dados inválidos
- **THEN** a mensagem de erro continua visível no próprio formulário até a correção

### Requirement: Cancelamento do lançamento

A tela Novo registro SHALL exibir o botão Cancelar ao lado de Salvar registro. Cancelar SHALL descartar o preenchimento atual, incluindo a foto escolhida, e SHALL voltar à tela inicial sem gravar nenhum registro. Durante o salvamento, Cancelar SHALL ficar desabilitado.

#### Scenario: Cancelar o lançamento
- **WHEN** o operador toca em Cancelar no formulário de Novo registro
- **THEN** os campos e a foto são descartados e o aplicativo volta ao dashboard sem criar registro

#### Scenario: Cancelar bloqueado durante o salvamento
- **WHEN** o salvamento do registro está em andamento
- **THEN** o botão Cancelar fica desabilitado junto com o botão Salvar

### Requirement: Atualização manual do dashboard

Na tela inicial, o botão Atualizar SHALL solicitar uma nova consulta ao servidor dos últimos registros da conta e SHALL exibir um indicador animado de carregamento enquanto a requisição estiver em andamento. A lista anterior SHALL permanecer visível durante a atualização. Em caso de sucesso, a lista e o cache SHALL ser atualizados com os dados do servidor; em caso de falha, a lista anterior SHALL permanecer e o erro SHALL ser mostrado. Sem conexão, o botão SHALL NOT contatar o servidor.

#### Scenario: Atualizar com conexão
- **WHEN** o operador toca em Atualizar no dashboard com conexão
- **THEN** o botão mostra o indicador animado, consulta o servidor e substitui a lista pelos registros mais recentes

#### Scenario: Falha ao atualizar
- **WHEN** a consulta do botão Atualizar falha
- **THEN** a lista anterior continua na tela e a mensagem de erro é exibida com opção de tentar de novo

#### Scenario: Atualizar sem conexão
- **WHEN** o operador toca em Atualizar sem conexão
- **THEN** o aplicativo mantém a lista em cache e não contata o servidor
