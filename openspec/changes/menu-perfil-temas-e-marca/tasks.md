## 1. Tema: resolução, persistência e tokens

- [x] 1.1 Criar `src/theme.ts` com os tipos `Modo Tema` (`claro`, `escuro`, `sistema`) e `Tema Resolvido` (`claro`, `escuro`), a função pura `resolverTema(modo, prefereEscuro)` e a chave de armazenamento do aparelho; `npm run typecheck` deve passar.
- [x] 1.2 Implementar em `src/theme.ts` a leitura e a gravação da preferência em `localStorage` com `try/catch`, validando valores desconhecidos e caindo em `sistema` quando a leitura falhar.
- [x] 1.3 Implementar em `src/theme.ts` a aplicação do tema no documento: `data-theme` no `<html>`, `color-scheme` correspondente e atualização do `meta[name="theme-color"]`; o módulo deve expor uma forma de observar mudanças de `prefers-color-scheme` quando o modo for `sistema` e remover o listener ao encerrar.
- [x] 1.4 Adicionar no `<head>` do `index.html` o script de boot que lê a preferência, resolve o modo `sistema` e aplica `data-theme` e `color-scheme` antes do script da aplicação; abrir a página com a chave salva deve renderizar o tema correto já no primeiro paint.
- [x] 1.5 Substituir em `src/styles.css` a paleta única por tokens de tema claro e escuro, incluindo `--fundo`, `--fundo-2`, `--superficie`, `--superficie-2`, `--borda`, `--texto`, `--texto-suave`, `--acento`, `--acento-forte`, `--acento-texto`, `--acento-suave`, `--logo-tinta` e os tokens de `ok`, `pendente` e `erro`.
- [x] 1.6 Trocar os literais de cor de `src/styles.css` (topo, abas, foco, grupo de parada, chips e mensagens) pelos tokens; `grep -nE '#[0-9a-fA-F]{3,8}|rgba?\(' src/styles.css` deve mostrar apenas as definições de token, sem usos soltos.
- [x] 1.7 Garantir que o tema claro use fundo off-white `#f6f7f9` e superfícies brancas, e que o escuro mantenha a base naval atual; os dois blocos devem cobrir todas as telas sem sobra de cor fixa.

## 2. Marca no cabeçalho, login e carregamento

- [x] 2.1 Criar `src/components/MarcaOmr.vue` com o lockup real da OMR em imagem (símbolo, OMR e CONSTRUÇÕES), seguido do texto "Frota"; o componente deve receber apenas o tamanho e expor o nome acessível "OMR Construções — Frota".
- [x] 2.2 Usar `MarcaOmr` no cabeçalho autenticado e na tela de carregamento de `src/App.vue`, removendo os textos `marca-omr` e `marca-sub` desses dois lugares.
- [x] 2.3 Usar `MarcaOmr` em `src/screens/Login.vue` no lugar do texto "OMR", mantendo a palavra "Frota" e o bloco de marca centralizado.
- [x] 2.4 Verificar no navegador que o quadrado interno do símbolo fica escuro no tema claro e claro no tema escuro, com fundo transparente nos dois casos.
- [x] 2.5 Usar o PNG oficial da logo como fonte, recortar o conteúdo e gerar `omr-logo-escura.png` (preta, tema claro) e `omr-logo-clara.png` (preta trocada por `#f5f5f5`, tema escuro) em `src/assets/brand/`, alternando por `html[data-theme='dark']`.
- [x] 2.6 Manter o texto "Frota" ao lado do lockup em todas as telas, inclusive no login, no cabeçalho e no carregamento.
- [x] 2.7 Gerar `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` e `icon-512.png` somente com a marca, sem o texto, usando `omr-logo-escura.png` sobre fundo branco.
- [x] 2.8 Reprocessar as novas imagens em alta resolução de `brand` para as logos do app (recorte e 900 px) e para os ícones, preservando os originais em `brand/originais/`.
- [x] 2.9 Ajustar o lockup do cabeçalho para 32 px, garantindo que a marca mais larga continue cabendo em 320 px ao lado das ações.
- [x] 2.10 Aplicar cantos arredondados nos ícones com fundo branco, mantendo as bordas externas transparentes e a marca centralizada.
- [x] 2.11 Mostrar no cabeçalho a bolinha de status junto com o texto "Online"/"Offline", mantendo as ações de instalação e avatar.

## 3. Menu do operador, tela de perfil e saída compartilhada

- [x] 3.1 Extrair o fluxo de saída de `src/screens/Settings.vue` para um módulo compartilhado que concentre a mensagem de pendências, o `logout()` quando online, o `clearSession` e a limpeza do token; `npm run typecheck` deve passar.
- [x] 3.2 Refatorar `src/screens/Settings.vue` para usar o fluxo compartilhado, renomear o título da tela de "Ajustes" para "Perfil" e manter nome, foto e Sincronização na mesma tela.
- [x] 3.3 Adicionar o menu popover no `src/App.vue`, aberto pelo avatar, com os itens Perfil e Sair e o seletor de tema; o menu deve fechar ao clicar fora, ao pressionar Escape e depois de Perfil/Sair, devolvendo o foco ao avatar.
- [x] 3.4 Expor no avatar `aria-haspopup="menu"` e `aria-expanded`, e no seletor de tema um grupo de três botões com o modo atual marcado e navegável por teclado.
- [x] 3.5 Ligar o seletor do menu ao `src/theme.ts`: escolher claro, escuro ou sistema deve aplicar o tema imediatamente, gravar a preferência e atualizar o modo indicado.
- [x] 3.6 Ligar o Sair do menu ao fluxo compartilhado da tarefa 3.1 e garantir que, ao concluir, a sessão local seja zerada e o app volte ao login.
- [x] 3.7 Fazer o Voltar da tela de perfil e o voltar do navegador, quando a tela de perfil estiver aberta, levarem à tela inicial com a sessão mantida; `npm run typecheck` deve passar.

## 4. Instalação no login

- [x] 4.1 Criar `src/components/BotaoInstalar.vue` com o SVG de instalação hoje inline no `App.vue`, recebendo tamanho/variante, `type="button"` e `aria-label="Instalar aplicativo"`.
- [x] 4.2 Substituir o botão inline do cabeçalho em `src/App.vue` pelo `BotaoInstalar` em tamanho discreto.
- [x] 4.3 Passar `installable` do `App.vue` para o `Login.vue` e fazer o login emitir `install`; o login não deve registrar listener próprio de `beforeinstallprompt`.
- [x] 4.4 Adicionar em `Login.vue` uma linha de ação com o botão Entrar ocupando o espaço restante e o `BotaoInstalar` de 48×48 à direita, renderizado apenas quando `installable` for verdadeiro.
- [x] 4.5 Garantir que, sem instalação disponível, o botão Entrar ocupe a largura toda sem espaço vazio, e que o clique no ícone não submeta o formulário.
- [x] 4.6 Garantir que instalar ou dispensar o convite esconda o botão tanto no login quanto no cabeçalho, e que um novo `beforeinstallprompt` volte a mostrá-lo.

## 5. Testes automatizados

- [x] 5.1 Criar testes de unidade para `resolverTema`: modo `sistema` com preferência escura e clara, e modos explícitos ignorando a preferência do sistema.
- [x] 5.2 Criar testes de unidade para a leitura e gravação da preferência: valor válido, valor ausente, valor inválido e exceção do armazenamento, sempre com fallback para `sistema`.
- [x] 5.3 Extrair para função pura o texto do aviso de saída com pendências e testar zero, um e vários registros, com singular e plural corretos.
- [x] 5.4 Rodar `docker compose exec -T pwa npm test` a partir de `/home/ronan/omr` e confirmar que toda a suíte passa, incluindo os testes novos.
- [x] 5.5 Rodar `docker compose exec -T pwa npm run typecheck` e confirmar que não há erros de tipo.

## 6. Verificação manual e documentação

- [x] 6.1 Abrir o app em tema claro, escuro e sistema; recarregar em cada modo e confirmar que não há flash de tema errado e que a escolha permanece.
- [x] 6.2 Trocar o tema do sistema operacional com o app em modo `sistema` e confirmar que a interface acompanha sem recarregar.
- [x] 6.3 Sair da conta e entrar de novo, e simular 401; confirmar que o tema escolhido permanece e que os dados de sessão são limpos.
- [x] 6.4 Percorrer login, dashboard, novo registro, histórico, perfil, mensagens e carregando nos dois temas, conferindo contraste e ausência de cores fixas.
- [x] 6.5 Abrir o menu pelo avatar e pelo teclado, navegar por Perfil, tema e Sair, fechar com Escape e com clique fora, e confirmar o retorno de foco ao avatar.
- [x] 6.6 Confirmar que Perfil abre a tela com nome, foto e Sincronização, e que o Sair do menu e o da tela mostram o mesmo aviso quando há registros pendentes.
- [x] 6.7 Testar a instalação no Chrome Android e no Chrome desktop: o ícone aparece no login e no cabeçalho, abre a confirmação nativa, some após instalar ou dispensar e não aparece quando não há convite.
- [x] 6.8 Testar o layout em 320 px de largura, confirmando que o menu não estoura a tela e que a linha Entrar + instalar continua utilizável.
- [x] 6.9 Atualizar o `README.md` com os novos componentes, o módulo de tema e a observação de que a preferência de tema é por aparelho e sobrevive ao logout.
- [x] 6.10 Rodar `docker compose exec -T pwa npm run build` a partir de `/home/ronan/omr` e confirmar que o build termina sem erro.

## 7. Sincronização pelo dashboard

- [x] 7.1 Adicionar `rotuloSincronizacao(pendentes, sincronizando)` em `src/dashboard.ts`, devolvendo "Tudo sincronizado", "Sincronizar 1 registro", "Sincronizar N registros" ou "Sincronizando…".
- [x] 7.2 Passar `syncing` do `App.vue` para o `Dashboard` e fazer o dashboard emitir `sync`, usando a mesma função de sincronização do App.
- [x] 7.3 Substituir o selo de pendências do dashboard por um botão vermelho compacto com o texto de sincronização, desabilitado sem conexão ou durante o envio, mantendo "Tudo sincronizado" quando não houver pendentes.
- [x] 7.4 Criar teste de unidade para `rotuloSincronizacao` com zero, um, vários e estado de envio.
- [x] 7.5 Rodar `docker compose exec -T pwa npm test` e `npm run typecheck` e confirmar que a suíte e a tipagem passam.
- [x] 7.6 Verificar no navegador o botão com um, vários e zero pendentes, o estado desabilitado sem conexão e a atualização após sincronizar.

## 8. Avisos como toast

- [x] 8.1 Criar `src/toast.ts` com estado compartilhado, tempo de exibição, substituição de mensagem, fechamento manual e ação opcional.
- [x] 8.2 Criar `src/components/Toast.vue` fixo na parte inferior, com `role` acessível, botão de fechar e ação opcional, respeitando `prefers-reduced-motion`.
- [x] 8.3 Usar o toast no `App.vue` para o resultado da sincronização, no `Settings.vue` para nome/foto e no `NewRecord.vue` para registro salvo, com a ação "Ver no início".
- [x] 8.4 Criar testes de unidade do toast para desaparecimento automático, substituição, fechamento manual e execução da ação.
- [x] 8.5 Rodar `docker compose exec -T pwa npm test` e `npm run typecheck` e confirmar que a suíte e a tipagem passam.
- [x] 8.6 Verificar no navegador que o toast aparece, some sozinho, fecha no botão e executa a ação "Ver no início".

## 9. Cancelar lançamento e atualizar dashboard

- [x] 9.1 Adicionar o botão Cancelar ao lado de Salvar registro, descartando campos e foto e voltando ao início sem gravar.
- [x] 9.2 Desabilitar Cancelar e Salvar durante o salvamento.
- [x] 9.3 Fazer o botão Atualizar do dashboard consultar o servidor com o estado de carregamento ativo e exibir spinner animado ao lado de "Atualizando…".
- [x] 9.4 Adicionar o spinner em CSS com tokens de tema e respeito a `prefers-reduced-motion`.
- [x] 9.5 Criar teste de unidade para `rotuloAtualizacao` nos estados parado e carregando.
- [x] 9.6 Rodar `docker compose exec -T pwa npm test` e `npm run typecheck`.
- [x] 9.7 Verificar no navegador Cancelar sem gravar, Cancelar bloqueado durante o salvamento e Atualizar com spinner, sucesso e falha.
