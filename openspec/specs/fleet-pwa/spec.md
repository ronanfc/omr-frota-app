# fleet-pwa Specification

## Purpose

Entrega o aplicativo de campo da frota como PWA instalável: o operador lança o dia pelo celular, continua trabalhando sem sinal e envia tudo ao servidor quando a conexão volta, sem perder nem duplicar registros. Mantém também o nome e a foto do operador em sincronia com o painel do site, exibidos inclusive offline.

## Requirements

### Requirement: Aplicativo instalável

O aplicativo SHALL ser publicado em `/frota/` da mesma instância do site, com manifesto e service worker, e SHALL poder ser instalado na tela inicial do Android sem loja de aplicativos. O aplicativo SHALL atender aos critérios de instalabilidade do navegador — manifesto servido como `application/manifest+json`, ícones de 192 px e 512 px, service worker e mesma origem — para que o ícone de instalação apareça na barra de endereço, e SHALL exibir um botão discreto de instalação no canto superior direito quando o navegador oferecer a instalação.

#### Scenario: Instalação pelo navegador
- **WHEN** o operador abre `/frota/` no Chrome do Android
- **THEN** o navegador oferece instalar o aplicativo e ele abre em tela cheia com ícone próprio

#### Scenario: Ícone de instalação na barra de endereço
- **WHEN** o aplicativo é aberto em contexto seguro e atende aos critérios do manifesto
- **THEN** o Chrome exibe o ícone de instalação na barra de endereço, sem precisar de ação do operador

#### Scenario: Botão discreto no cabeçalho
- **WHEN** o navegador oferece a instalação
- **THEN** o cabeçalho mostra um botão discreto de instalar que abre a confirmação do navegador e desaparece depois da instalação

#### Scenario: Navegador sem instalação disponível
- **WHEN** o navegador não oferece instalação (por exemplo, já instalado ou sem suporte)
- **THEN** o botão de instalar não aparece e o restante da tela permanece inalterado

### Requirement: Atualização do aplicativo instalado

O aplicativo SHALL verificar a existência de uma nova versão do service worker
ao voltar ao primeiro plano/ficar visível, ao receber foco, ao recuperar a
conexão e periodicamente enquanto estiver aberto, respeitando um intervalo
mínimo entre consultas e sem sobrepor consultas em andamento. Falhas de rede na
verificação SHALL ser ignoradas até o próximo gatilho. Ao encontrar uma versão
nova e ativá-la, o aplicativo SHALL assumir o build novo, recarregando a página.

#### Scenario: Nova versão ao retomar o app
- **WHEN** o aplicativo instalado está em segundo plano com um build antigo e volta a ficar visível depois de um deploy que gerou um novo `sw.js`
- **THEN** o aplicativo consulta o service worker, ativa a versão nova e recarrega com o build atualizado

#### Scenario: Nova versão ao receber foco
- **WHEN** a janela do aplicativo recebe foco depois de um deploy
- **THEN** o aplicativo consulta o service worker e aplica a versão nova quando existir

#### Scenario: Nova versão ao recuperar a conexão
- **WHEN** a conexão volta enquanto o aplicativo está aberto e há um deploy novo
- **THEN** o aplicativo consulta o service worker e atualiza

#### Scenario: Consulta periódica com o app aberto
- **WHEN** o aplicativo permanece aberto e um novo build é publicado
- **THEN** em até 30 minutos a verificação periódica encontra a versão nova e atualiza, sem precisar fechar o app

#### Scenario: Gatilhos simultâneos não duplicam consultas
- **WHEN** o app fica visível e recebe foco ao mesmo tempo ou uma consulta ainda está em andamento
- **THEN** apenas uma consulta ao service worker fica em execução e o intervalo mínimo evita consultas repetidas

#### Scenario: Falha na verificação não atrapalha o app
- **WHEN** o aparelho está sem conexão ou a consulta ao service worker falha
- **THEN** o erro é ignorado, o app continua funcionando na versão atual e uma nova tentativa acontece no próximo gatilho

### Requirement: Login e sessão no aparelho

O aplicativo SHALL autenticar com e-mail e senha da conta de operador cadastrada pelo administrador no painel do site e guardar o token no aparelho. Com token salvo, o aplicativo SHALL abrir no dashboard em modo offline, mostrando os dados em cache. O logout SHALL apagar o token local e o cache do dashboard, revogar o token no servidor quando houver conexão e preservar os registros pendentes no aparelho.

#### Scenario: Reabrir sem internet
- **WHEN** o operador abre o aplicativo já autenticado, sem conexão
- **THEN** ele entra direto no dashboard, com o nome do operador e a última lista de registros e equipamentos em cache

#### Scenario: Token recusado
- **WHEN** o servidor responde 401 a uma requisição
- **THEN** o aplicativo volta para a tela de login, apaga o cache do dashboard e preserva os registros pendentes

#### Scenario: Conta desativada
- **WHEN** o operador tenta entrar com credenciais corretas de uma conta desativada
- **THEN** o aplicativo mostra a mensagem de acesso desativado e não guarda token nem dados do usuário

#### Scenario: Logout revoga o acesso
- **WHEN** o operador escolhe sair com conexão
- **THEN** o token é revogado no servidor, removido do aparelho e o cache do dashboard é apagado

#### Scenario: Sair sem conexão
- **WHEN** o operador escolhe sair sem conexão
- **THEN** o token e o cache local são apagados, os registros pendentes continuam no aparelho e o servidor não é contatado

### Requirement: Tela inicial e dashboard do operador

Depois do login e sempre que houver token salvo, o aplicativo SHALL abrir no dashboard. O dashboard SHALL exibir a identificação do operador, incluindo a foto ou as iniciais, e os cinco registros mais recentes da conta autenticada, consultados no servidor com o filtro do próprio usuário, fundindo os registros pendentes do mesmo operador que ainda estão no aparelho. Sem conexão, o dashboard SHALL exibir a última lista guardada em cache. O dashboard SHALL NOT exibir registros de outro usuário.

#### Scenario: Login cai no dashboard
- **WHEN** o operador informa credenciais válidas
- **THEN** o aplicativo abre o dashboard com o nome e a foto (ou iniciais) do operador e a lista dos últimos registros

#### Scenario: Token salvo abre no dashboard
- **WHEN** o operador reabre o aplicativo já autenticado, com ou sem conexão
- **THEN** ele cai no dashboard, sem passar pela tela de login

#### Scenario: Últimos cinco da conta
- **WHEN** o dashboard carrega com conexão
- **THEN** ele consulta os registros da própria conta, limitados a cinco, e os exibe do mais recente para o mais antigo

#### Scenario: Registro pendente aparece
- **WHEN** o operador salva um registro sem conexão e volta ao dashboard
- **THEN** o registro aparece na lista com o rótulo de pendente

#### Scenario: Dashboard sem conexão
- **WHEN** o aplicativo é aberto sem conexão e existe lista guardada
- **THEN** o dashboard mostra a última lista em cache com a data da última atualização

#### Scenario: Falha ao atualizar preserva a lista
- **WHEN** a consulta ao servidor falha por rede ou erro do servidor
- **THEN** o dashboard mantém a última lista em cache e oferece tentar de novo

#### Scenario: Troca de operador não vaza dados
- **WHEN** o operador sai e outro usuário entra no mesmo aparelho
- **THEN** o dashboard do novo usuário não mostra registros nem cache do usuário anterior

#### Scenario: Dashboard vazio
- **WHEN** o operador autenticado ainda não tem registros
- **THEN** o dashboard mostra a mensagem de nenhum registro e o atalho para o Novo registro

### Requirement: Perfil do operador

O aplicativo SHALL exibir o nome e a foto do operador autenticado, os mesmos cadastrados no painel do site, no dashboard e nos ajustes; sem foto, SHALL exibir as iniciais do nome. O operador SHALL poder corrigir o próprio nome e enviar uma nova foto ou remover a própria foto, sempre com conexão. A imagem SHALL ser reduzida no aparelho antes do envio e MUST respeitar os formatos e o limite aceitos pela API. O nome e a foto exibidos SHALL ficar em cache no aparelho por usuário para uso offline e MUST ser apagados no logout, no 401 e na troca de operador, sem alterar os dados no servidor.

#### Scenario: Nome e foto do painel aparecem no app
- **WHEN** o administrador define o nome e a foto do operador no painel e o operador entra no aplicativo
- **THEN** o dashboard e os ajustes exibem o mesmo nome e a mesma foto, sem novo cadastro no app

#### Scenario: Sem foto usa iniciais
- **WHEN** o operador autenticado não tem foto cadastrada
- **THEN** o aplicativo exibe as iniciais do nome no lugar da imagem, sem ícone quebrado

#### Scenario: Operador corrige o próprio nome
- **WHEN** o operador, com conexão, informa um nome válido e salva
- **THEN** o aplicativo grava o nome na conta pelo servidor, atualiza o cabeçalho e o dashboard e o painel passa a exibir o novo nome

#### Scenario: Nome inválido é recusado
- **WHEN** o operador tenta salvar um nome vazio ou acima do limite aceito
- **THEN** o aplicativo mostra a mensagem de validação em português e mantém o nome anterior

#### Scenario: Nome antigo permanece no histórico
- **WHEN** o operador corrige o nome depois de já ter lançamentos
- **THEN** os lançamentos anteriores continuam exibindo o nome registrado no momento do envio

#### Scenario: Operador troca a própria foto
- **WHEN** o operador, com conexão, escolhe uma imagem válida e confirma a troca
- **THEN** o aplicativo envia a foto ao servidor, atualiza o avatar no dashboard e nos ajustes e o painel passa a exibir a mesma imagem

#### Scenario: Operador remove a foto
- **WHEN** o operador, com conexão, remove a própria foto
- **THEN** o aplicativo apaga a foto no servidor, volta a exibir as iniciais e o painel também deixa de mostrar a imagem

#### Scenario: Alteração de perfil offline é bloqueada
- **WHEN** o operador tenta salvar o nome, trocar ou remover a foto sem conexão
- **THEN** o aplicativo avisa que a alteração exige conexão e mantém o nome e a foto atuais

#### Scenario: Arquivo inválido mantém a foto atual
- **WHEN** o operador escolhe um arquivo que não é imagem ou acima do limite aceito
- **THEN** o aplicativo mostra a mensagem de validação em português e preserva a foto anterior

#### Scenario: Falha no envio mantém o perfil atual
- **WHEN** o salvamento do nome ou o envio da foto falha por rede ou erro do servidor
- **THEN** o aplicativo mantém o nome e a foto anteriores e oferece tentar de novo

#### Scenario: Troca de operador não mostra o perfil anterior
- **WHEN** o operador A sai e o operador B entra no mesmo aparelho
- **THEN** o aplicativo não exibe o nome nem a foto de A para B e apaga o cache de perfil de A

#### Scenario: Token recusado limpa o perfil local
- **WHEN** o servidor responde 401 a uma requisição
- **THEN** o aplicativo apaga o nome e a foto em cache do aparelho, sem alterar a conta no servidor

### Requirement: Abas do aplicativo

O aplicativo SHALL oferecer as abas Início, Novo registro e Histórico, com os ajustes acessíveis pelo cabeçalho, mantendo o conteúdo e os rótulos do MVP em português. A aba Início SHALL ser o dashboard e a tela inicial do aplicativo. O aplicativo SHALL NOT oferecer aba nem tela de cadastro da frota.

#### Scenario: Navegação entre abas
- **WHEN** o operador alterna entre as abas
- **THEN** a aba escolhida aparece ativa e as demais ficam ocultas

#### Scenario: Ajustes no cabeçalho
- **WHEN** o operador está em qualquer aba
- **THEN** Início, Novo registro e Histórico aparecem na barra inferior e os ajustes ficam acessíveis pelo cabeçalho

#### Scenario: Sem cadastro de frota
- **WHEN** o operador percorre a barra inferior e o cabeçalho
- **THEN** não existe acesso a cadastro ou edição de equipamentos

### Requirement: Lançamento do registro

A aba Novo registro SHALL conter: identificação do equipamento por leitura de QR (ou seleção manual após falha de leitura), data e horário de abertura, horímetro/quilometragem de abertura com foto de close do visor, situação, local/obra, abastecimento, observações e foto do equipamento. O nome do operador MUST ser o do usuário autenticado e não SHALL ser um campo do formulário. Ao salvar, o registro SHALL ser criado aberto e SHALL permanecer aberto até o encerramento. O bloco de parada SHALL aparecer apenas para situações de parada, tornando obrigatórios data, hora e motivo. Data, horário da parada e horário de abertura SHALL abrir preenchidos com a data e hora atuais. A lista de equipamentos SHALL ser carregada do servidor, mantida em cache para uso offline e apresentada apenas como opção de formulário, sem edição no aplicativo.

#### Scenario: Bloco de parada condicional
- **WHEN** o operador escolhe Parada por defeito
- **THEN** o bloco de parada aparece e passa a exigir data, hora e motivo

#### Scenario: Bloco de parada escondido
- **WHEN** o operador escolhe Em operação
- **THEN** o bloco de parada fica oculto e o registro pode ser salvo sem esses dados

#### Scenario: Foto pela câmera
- **WHEN** o operador toca em Foto do equipamento em um celular
- **THEN** o aplicativo oferece a câmera traseira e anexa a imagem ao registro

#### Scenario: Lista de equipamentos em cache
- **WHEN** o aplicativo é aberto sem conexão depois de já ter carregado a lista de equipamentos
- **THEN** o formulário de Novo registro oferece os equipamentos guardados no aparelho no modo manual

#### Scenario: Cadastro não é editável no app
- **WHEN** o operador precisa corrigir modelo, identificação ou horímetro de um equipamento
- **THEN** o aplicativo não oferece essa edição; a correção é feita no painel do site

#### Scenario: Equipamento identificado por QR
- **WHEN** o operador lê o QR de um equipamento
- **THEN** o formulário preenche a ficha da máquina e mantém o equipamento travado, sem o campo de seleção

#### Scenario: Modo manual após falha do QR
- **WHEN** a leitura do QR falha e o operador escolhe continuar manualmente
- **THEN** o formulário oferece a seleção de equipamentos em cache e segue sem o campo operador

#### Scenario: Registro criado aberto
- **WHEN** o operador salva o lançamento completo
- **THEN** o registro é criado aberto, com a leitura de abertura, e aparece no histórico com a ação Encerrar

#### Scenario: Fotos do registro
- **WHEN** o operador salva a abertura
- **THEN** o registro leva a foto obrigatória do visor de abertura e, se houver, a foto do equipamento; a foto do visor de encerramento é adicionada no encerramento

### Requirement: Registro offline com fila

Ao salvar, o aplicativo SHALL gravar o registro no aparelho antes de qualquer contato com o servidor, exibir confirmação e incluí-lo na fila de envio. Um registro pendente MUST sobreviver ao fechamento e à reabertura do aplicativo.

#### Scenario: Salvar sem conexão
- **WHEN** o operador salva um registro em modo avião
- **THEN** a confirmação informa que o registro ficou pendente e ele aparece no dashboard e no histórico marcados como pendente

#### Scenario: Fechar o aplicativo com registro pendente
- **WHEN** o aplicativo é fechado e reaberto depois
- **THEN** o registro pendente continua na fila, no dashboard e no histórico

#### Scenario: Formulário é limpo após salvar
- **WHEN** o operador salva um registro
- **THEN** o formulário volta ao estado inicial, com data e hora atualizadas

### Requirement: Propriedade dos registros pendentes

Cada registro gravado no aparelho SHALL guardar o identificador do usuário que o criou. A sincronização MUST enviar somente os registros do usuário autenticado. Registros pendentes de outro usuário SHALL permanecer no aparelho, sem serem enviados com o token atual e sem aparecerem no dashboard ou no histórico de quem não os criou.

#### Scenario: Operador A deixa pendente e B entra
- **WHEN** o operador A sai com um registro pendente e o operador B entra no mesmo aparelho
- **THEN** o registro de A não aparece no dashboard nem no histórico de B e não é enviado com o token de B

#### Scenario: Dono volta a entrar
- **WHEN** o operador A entra novamente no aparelho
- **THEN** o registro pendente de A volta a aparecer no dashboard e no histórico e é enviado na sincronização

#### Scenario: Logout com pendências
- **WHEN** o operador escolhe sair com registros pendentes
- **THEN** o aplicativo avisa que os registros ficam no aparelho e só serão enviados quando o mesmo usuário entrar de novo

### Requirement: Sincronização com o servidor

O aplicativo SHALL enviar a fila do usuário autenticado ao servidor ao abrir, ao recuperar conexão, depois de salvar um registro com conexão e por ação explícita do operador. Cada envio MUST usar o identificador único do registro, de modo que reenvios não gerem duplicatas. Falha de envio SHALL manter o registro pendente, com o motivo visível.

#### Scenario: Fila vazia ao recuperar conexão
- **WHEN** a conexão volta com registros pendentes do usuário autenticado
- **THEN** o aplicativo envia todos e os marca como sincronizados

#### Scenario: Reenvio não duplica
- **WHEN** o mesmo registro pendente é enviado duas vezes
- **THEN** o servidor mantém um único registro e o aplicativo marca como sincronizado

#### Scenario: Falha mantém pendente
- **WHEN** o envio falha por erro do servidor
- **THEN** o registro continua pendente, com a mensagem de erro visível e opção de tentar de novo

#### Scenario: Registro de outro usuário não é enviado
- **WHEN** o aparelho tem registros pendentes de um usuário anterior
- **THEN** a sincronização do usuário atual ignora esses registros e os mantém no aparelho

### Requirement: Histórico e exportação CSV

A aba Histórico SHALL listar os registros do usuário autenticado, do mais recente para o mais antigo, com os dados do registro, origem do horímetro, estado aberto/encerrado, aviso de cache e estado de sincronização, exibindo Encerrar nos abertos, e SHALL permitir exportar CSV. Com conexão, SHALL atualizar ao acessar a aba, ao tocar de novo nela, ao retomar o app e após sincronizar, paginando 20 registros com Carregar mais e oferecendo Atualizar manual; sem conexão, SHALL mostrar todos os registros locais com Atualizar e Carregar mais desabilitados.

#### Scenario: Histórico vazio
- **WHEN** não há registros do usuário autenticado no aparelho nem no servidor
- **THEN** a aba mostra a mensagem de nenhum registro salvo

#### Scenario: Exportação CSV
- **WHEN** o operador toca em Exportar CSV
- **THEN** o arquivo é baixado com separador ponto e vírgula e codificação compatível com o Excel em português, com todos os registros do usuário disponíveis no aparelho, independentemente da página carregada

#### Scenario: Registro pendente aparece no histórico
- **WHEN** existe um registro ainda não sincronizado do usuário autenticado
- **THEN** o histórico o exibe com o rótulo de pendente entre os primeiros registros, sem contar no limite de 20 do servidor

#### Scenario: Histórico não mistura operadores
- **WHEN** o aparelho já foi usado por outro usuário
- **THEN** o histórico mostra apenas os registros do usuário autenticado

#### Scenario: Origem do horímetro no histórico
- **WHEN** o registro foi salvo com horímetro lido por OCR ou digitado manualmente
- **THEN** o histórico e o CSV mostram a origem correspondente na abertura e no encerramento

#### Scenario: Aviso de cache no histórico e no CSV
- **WHEN** o registro recebeu aviso de cache desatualizado no sync
- **THEN** o histórico e o CSV exibem o aviso junto do registro

#### Scenario: Registro aberto mostra Encerrar
- **WHEN** o histórico exibe um registro aberto do usuário
- **THEN** o registro mostra a ação Encerrar

#### Scenario: Registro encerrado não mostra Encerrar
- **WHEN** o histórico exibe um registro encerrado
- **THEN** o registro mostra o estado encerrado e não oferece a ação Encerrar

#### Scenario: Encerramento no CSV
- **WHEN** o operador exporta o CSV com registros encerrados
- **THEN** o arquivo inclui o estado, a data e hora de encerramento e a leitura de encerramento

#### Scenario: Atualização ao acessar a aba
- **WHEN** o operador entra na aba Histórico com conexão
- **THEN** o aplicativo consulta no servidor os 20 registros mais recentes da conta, reconcilia com o aparelho e exibe o resultado, mostrando spinner durante a busca e a lista local enquanto ela não termina

#### Scenario: Re-toque na aba ativa
- **WHEN** o operador já está no Histórico e toca de novo na aba Histórico com conexão
- **THEN** o aplicativo revalida as páginas já carregadas no servidor, mantendo a quantidade carregada

#### Scenario: Retomada do app no Histórico
- **WHEN** o aplicativo volta ao primeiro plano ou recebe foco com a aba Histórico aberta e conexão
- **THEN** o aplicativo revalida as páginas já carregadas no servidor e mantém os registros já carregados, sem voltar para 20

#### Scenario: Atualização manual
- **WHEN** o operador toca em Atualizar com conexão
- **THEN** o aplicativo busca no servidor as páginas já carregadas, reconcilia e atualiza a lista, sem enviar registros pendentes, mostrando spinner e o rótulo Atualizando…

#### Scenario: Atualizar offline
- **WHEN** o aparelho está sem conexão
- **THEN** o botão Atualizar e o botão Carregar mais ficam desabilitados e o histórico mostra todos os registros locais do usuário

#### Scenario: Falha ao atualizar
- **WHEN** a consulta ao servidor falha por rede ou erro do servidor
- **THEN** o histórico mantém a lista utilizável com os registros locais do aparelho, avisa que não foi possível atualizar e oferece Tentar de novo, sem apagar os dados locais

#### Scenario: Horário da última atualização
- **WHEN** uma atualização do servidor termina com sucesso
- **THEN** o histórico exibe Atualizado em HH:mm com o horário local dessa atualização

#### Scenario: Paginação em 20 registros
- **WHEN** a conta tem mais de 20 registros no servidor
- **THEN** o histórico mostra os 20 mais recentes, acrescidos dos pendentes locais, e oferece o botão Carregar mais

#### Scenario: Carregar mais
- **WHEN** o operador toca em Carregar mais com conexão
- **THEN** o aplicativo busca os próximos 20 registros no servidor, reconcilia e acrescenta os novos à lista sem duplicar, mostrando spinner durante a busca

#### Scenario: Fim da lista
- **WHEN** a última página do servidor já foi carregada
- **THEN** o botão Carregar mais deixa de ser exibido

#### Scenario: Falha ao carregar mais
- **WHEN** a busca da próxima página falha
- **THEN** os registros já carregados permanecem e o operador pode tentar de novo

### Requirement: Ajustes do aplicativo

Os ajustes SHALL permitir sincronizar manualmente, corrigir o nome do operador, trocar ou remover a foto do operador e sair, mostrando a quantidade de registros pendentes do usuário autenticado.

#### Scenario: Edição do nome nos ajustes
- **WHEN** o operador toca no nome, informa um nome válido e salva
- **THEN** o aplicativo grava o nome pelo servidor e atualiza o cabeçalho e o dashboard

#### Scenario: Troca de foto nos ajustes
- **WHEN** o operador toca em Trocar foto nos ajustes e escolhe uma imagem
- **THEN** o aplicativo envia a foto ao servidor e atualiza o avatar no dashboard e nos ajustes

#### Scenario: Remoção de foto nos ajustes
- **WHEN** o operador toca em Remover foto nos ajustes
- **THEN** o aplicativo apaga a foto no servidor e volta a exibir as iniciais

#### Scenario: Sincronização manual
- **WHEN** o operador toca em Sincronizar
- **THEN** a fila do usuário autenticado é enviada e o aplicativo mostra quantos registros foram enviados ou continuam pendentes

#### Scenario: Aviso ao sair com pendências
- **WHEN** o operador toca em Sair com registros pendentes
- **THEN** o aplicativo avisa que os registros ficam no aparelho até o mesmo usuário entrar de novo

### Requirement: Contexto seguro na rede local

O aplicativo SHALL ser servido por HTTPS para que o service worker seja
registrado e a instalação esteja disponível, tanto no servidor de
desenvolvimento quanto no build publicado pelo site. A instalação SHALL
funcionar em Android e em iPhone quando a autoridade certificadora local
estiver confiável no aparelho.

#### Scenario: Instalação em Android pela rede local
- **WHEN** o operador abre `https://<ip>/frota/` no Chrome do Android com a
  autoridade certificadora local instalada
- **THEN** o service worker é registrado e o navegador oferece instalar o
  aplicativo

#### Scenario: Instalação em iPhone pela rede local
- **WHEN** o operador abre `https://<ip>/frota/` no Safari do iPhone com o
  perfil da autoridade certificadora instalado e confiável
- **THEN** o aplicativo abre em tela cheia e pode ser adicionado à tela de
  início

#### Scenario: Acesso por HTTP
- **WHEN** o operador abre o aplicativo por `http://<ip>/frota/`
- **THEN** o navegador não registra o service worker, não oferece instalação e
  o servidor redireciona para HTTPS

#### Scenario: Certificado não confiável no aparelho
- **WHEN** o operador abre o endereço HTTPS sem a autoridade certificadora
  local instalada ou sem confiança total habilitada
- **THEN** o navegador exibe aviso de certificado e a instalação do aplicativo
  não é oferecida

### Requirement: Leitura do QR do equipamento

A aba Novo registro SHALL começar pela leitura do QR do equipamento. O QR de equipamento SHALL ter o formato de texto puro `OMR-FROTA <8 hex> - <nome>`; um QR sem o prefixo `OMR-FROTA ` SHALL ser tratado como falha de leitura. O formato antigo com `:` SHALL continuar aceito para etiquetas já impressas. O código lido SHALL ser resolvido na lista de equipamentos em cache comparando com o `short_code` e, quando encontrado, o aplicativo SHALL exibir a ficha da máquina com código, nome, tipo, modelo e última leitura, travar o campo de equipamento e permitir apenas uma nova leitura. Se a leitura falhar por etiqueta danificada, câmera indisponível ou permissão negada, o aplicativo SHALL oferecer o modo manual, com a seleção de equipamento a partir do cache, sem editar o cadastro. Se o código não for encontrado e houver conexão, o aplicativo SHALL atualizar a lista e tentar de novo uma vez; se continuar sem encontrar, SHALL exibir uma mensagem central de “Equipamento não localizado” e oferecer o modo manual. Sem conexão, SHALL informar que a lista precisa ser atualizada quando houver internet e oferecer o modo manual. Se já existir um registro aberto do mesmo equipamento para o usuário autenticado, o aplicativo SHALL retomar esse registro e mostrar a ação de encerramento, em vez de criar outro.

#### Scenario: QR lido identifica o equipamento
- **WHEN** o operador lê um QR com um código de equipamento presente no cache
- **THEN** o aplicativo mostra a ficha da máquina e mantém o equipamento travado no formulário

#### Scenario: QR ilegível abre o modo manual
- **WHEN** a etiqueta está danificada, a câmera não está disponível ou a permissão foi negada
- **THEN** o aplicativo oferece o modo manual com a seleção de equipamentos em cache

#### Scenario: Código não encontrado com conexão
- **WHEN** o código lido não está no cache e o aparelho está online
- **THEN** o aplicativo atualiza a lista, tenta de novo e, se ainda não encontrar, mostra a mensagem central de equipamento não localizado com a opção de criar manualmente

#### Scenario: Código não encontrado sem conexão
- **WHEN** o código lido não está no cache e o aparelho está offline
- **THEN** o aplicativo informa que é preciso conexão para atualizar a lista e oferece o modo manual

#### Scenario: QR no formato OMR-FROTA
- **WHEN** o operador lê `OMR-FROTA 38A29FD7 - Pérola`
- **THEN** o aplicativo extrai o código `38A29FD7`, resolve o equipamento no cache pelo `short_code` e ignora o nome do payload

#### Scenario: QR no formato antigo com dois-pontos
- **WHEN** o operador lê `OMR-FROTA:38A29FD7-Pérola`
- **THEN** o aplicativo extrai o código `38A29FD7` e resolve o equipamento, mantendo a compatibilidade com etiquetas já impressas

#### Scenario: QR que não é de equipamento
- **WHEN** o QR lido não tem o prefixo `OMR-FROTA` ou não traz um código de 8 hex válido
- **THEN** o aplicativo trata como falha de leitura e oferece escanear de novo ou continuar manualmente

#### Scenario: Ficha da máquina exibida
- **WHEN** o equipamento é identificado
- **THEN** a ficha mostra código, nome, tipo, modelo e última leitura conhecida antes de liberar os demais campos

#### Scenario: Equipamento não editável após a leitura
- **WHEN** o operador está com a ficha da máquina travada
- **THEN** o formulário não oferece edição nem troca de equipamento sem uma nova leitura do QR

#### Scenario: Registro aberto é retomado no scan
- **WHEN** o operador lê o QR de um equipamento que já tem um registro aberto dele
- **THEN** o aplicativo mostra o registro aberto com a ação de encerramento, sem criar outro

### Requirement: Operador do registro

O formulário de Novo registro SHALL NOT exibir campo de operador. O aplicativo MUST gravar como operador o nome do usuário autenticado no momento da criação do registro, mantendo `operator_name` no envio à API. O histórico e a exportação CSV SHALL continuar exibindo o nome registrado no momento da criação, mesmo que o operador altere o próprio nome depois.

#### Scenario: Operador é o usuário autenticado
- **WHEN** o operador autenticado salva um registro
- **THEN** o registro é gravado com o nome da conta autenticada, sem digitação do nome

#### Scenario: Formulário sem campo operador
- **WHEN** o operador abre a aba Novo registro
- **THEN** o formulário não mostra o campo Operador

#### Scenario: Nome antigo permanece no histórico
- **WHEN** o operador altera o próprio nome depois de já ter lançamentos
- **THEN** os lançamentos anteriores continuam exibindo o nome gravado no momento da criação

### Requirement: Horímetro por foto de close

O lançamento (abertura) SHALL exigir uma foto de close do visor do horímetro de abertura e SHALL exibir, abaixo da foto, um campo de valor sempre editável. Quando houver conexão, o aplicativo SHALL enviar a foto ao serviço de OCR e, se a leitura retornar um valor plausível, preencher o campo com esse valor e indicar que ele foi lido automaticamente para conferência. Se o operador digitar enquanto a leitura automática ainda estiver em andamento, o valor digitado MUST prevalecer e a resposta do OCR SHALL ser descartada. Se o OCR não conseguir ler, o aplicativo SHALL deixar o campo aberto para digitação com mensagem em português. Sem conexão, o aplicativo SHALL NOT chamar o OCR, SHALL guardar a foto e SHALL abrir o campo para digitação informando que a leitura automática exige conexão. O aplicativo SHALL registrar a origem do horímetro de abertura como `ocr` quando o campo for preenchido pelo OCR e `manual` quando o operador digitar o valor. A foto do visor de abertura MUST ser enviada junto do registro e SHALL ser obrigatória para salvar.

#### Scenario: Foto do visor é obrigatória
- **WHEN** o operador tenta salvar sem a foto do visor do horímetro de abertura
- **THEN** o aplicativo impede o salvamento e pede a foto

#### Scenario: OCR preenche o campo editável
- **WHEN** o operador envia a foto do visor com conexão e o OCR lê um valor
- **THEN** o aplicativo preenche o campo com o valor, mostra o aviso de conferência e mantém o campo editável

#### Scenario: Digitação durante a leitura automática
- **WHEN** o operador digita o valor enquanto o OCR ainda está em andamento
- **THEN** o valor digitado prevalece, a resposta do OCR é descartada e a origem fica `manual`

#### Scenario: OCR não lê e libera a digitação
- **WHEN** o OCR não consegue ler o visor após as tentativas automáticas
- **THEN** o aplicativo deixa o campo vazio e editável, com a mensagem para digitar o valor

#### Scenario: Offline guarda a foto e libera a digitação
- **WHEN** o operador está sem conexão e tenta ler o visor
- **THEN** o aplicativo guarda a foto, não chama o OCR e abre o campo para digitação informando que a leitura automática exige internet

#### Scenario: Valor menor que a última leitura
- **WHEN** o valor informado é menor que a última leitura conhecida do equipamento
- **THEN** o aplicativo mostra um aviso de possível leitura errada e mantém o campo editável para correção

#### Scenario: Origem do horímetro registrada
- **WHEN** o registro é salvo
- **THEN** o aplicativo envia a foto do visor, o valor e a origem `ocr` ou `manual` ao servidor

### Requirement: Aviso de cache de equipamentos desatualizado

Cada registro criado a partir da lista de equipamentos em cache SHALL guardar a data do cache e um snapshot da identidade do equipamento (código, tipo, modelo, identificação e situação ativa). Antes de enviar registros pendentes, quando houver conexão, o aplicativo SHALL buscar a lista atual, comparar o snapshot por equipamento e, se o equipamento tiver saído da lista ou tiver código, tipo, modelo, identificação ou situação ativa diferentes, SHALL acrescentar ao registro um campo de texto `cache_warning` informando que os dados do equipamento vieram de uma lista desatualizada. A comparação da identidade MUST ignorar o horímetro atual. Além do snapshot, o aplicativo SHALL validar a leitura de abertura contra a maior leitura conhecida do equipamento: quando a leitura for menor, SHALL avisar no formulário e SHALL anexar ao mesmo `cache_warning` uma nota com a leitura informada e a leitura de referência, tanto na criação local quanto no sync. A abertura de um registro que já existe no servidor SHALL NOT ser revalidada no encerramento. Se a busca da lista falhar, o registro SHALL ser enviado mesmo assim, mantendo o aviso que já tiver sido gravado na criação.

#### Scenario: Cache antigo detectado no sync
- **WHEN** um registro pendente foi criado com um snapshot e a lista atualizada mostra o equipamento alterado ou ausente
- **THEN** o aplicativo grava o aviso de cache desatualizado no registro antes de enviá-lo

#### Scenario: Cache atual não gera aviso
- **WHEN** o snapshot do registro coincide com a lista atualizada
- **THEN** o registro é enviado sem aviso de cache

#### Scenario: Abertura menor que a última leitura
- **WHEN** o operador informa uma leitura de abertura menor que a maior leitura conhecida do equipamento
- **THEN** o formulário avisa, a nota é gravada no `cache_warning` na criação e o sync anexa a mesma nota ao aviso existente

#### Scenario: Abertura igual ou maior
- **WHEN** a leitura de abertura é igual ou maior que a última leitura conhecida do equipamento
- **THEN** o registro não recebe a nota de horímetro

#### Scenario: Validação offline no sync
- **WHEN** o registro foi criado offline com leitura menor que a última leitura conhecida e o sync consegue buscar a lista atual
- **THEN** a nota com as duas leituras é anexada ao `cache_warning` do registro

#### Scenario: Falha ao buscar a lista mantém o envio
- **WHEN** a busca da lista atualizada falha durante o sync
- **THEN** o registro é enviado mantendo o aviso que já tiver sido gravado na criação, se houver

### Requirement: Encerramento do registro

Todo registro criado no aplicativo SHALL nascer aberto e SHALL permanecer aberto até que o operador o encerre. O registro aberto SHALL exibir a ação “Encerrar” no histórico e no dashboard, inclusive quando o registro veio do servidor e não está na fila local do aparelho; nesse caso o aplicativo SHALL importar uma cópia local antes de enfileirar o encerramento. A ação SHALL abrir o formulário de encerramento, que SHALL exigir uma nova foto de close do visor, o valor do horímetro de encerramento e a data e hora de encerramento. O valor e a foto de encerramento SHALL seguir o mesmo fluxo de OCR online e digitação manual do horímetro de abertura, com campo editável. O aplicativo SHALL comparar o valor de encerramento com o de abertura; se for menor, SHALL avisar e manter o campo editável. Ao confirmar, o registro SHALL ficar encerrado e não SHALL poder ser editado nem reaberto no aplicativo. Sem conexão, o aplicativo SHALL gravar os dados e a foto do encerramento no aparelho, marcar o registro como encerrado localmente e enfileirar o encerramento para envio.

A sincronização SHALL enviar o encerramento de forma idempotente: se o registro ainda não foi criado no servidor, SHALL enviar o registro completo já encerrado; se já foi criado aberto, SHALL enviar o encerramento; reenviar o mesmo encerramento MUST NOT duplicar nem alterar um encerramento já confirmado. O encerramento SHALL ser permitido apenas ao usuário dono do registro. Falha no envio do encerramento SHALL manter o registro encerrado localmente, com a pendência visível e opção de tentar de novo.

#### Scenario: Registro criado aberto
- **WHEN** o operador salva o lançamento
- **THEN** o registro fica aberto e aparece com a ação Encerrar

#### Scenario: Ação Encerrar no histórico
- **WHEN** existe um registro aberto do usuário autenticado
- **THEN** o histórico mostra a ação Encerrar no registro

#### Scenario: Ação Encerrar no dashboard para registro do servidor
- **WHEN** o dashboard mostra um registro aberto que veio do servidor e não está na fila local
- **THEN** o aplicativo mostra a ação Encerrar, importa a cópia local antes de abrir o formulário e enfileira o encerramento normalmente

#### Scenario: Formulário de encerramento exige os dados finais
- **WHEN** o operador abre o encerramento
- **THEN** o aplicativo pede a foto do visor, o valor do horímetro e a data e hora de encerramento

#### Scenario: Encerramento online
- **WHEN** o operador confirma o encerramento com conexão
- **THEN** o registro fica encerrado, a ação Encerrar desaparece e o encerramento é enviado ao servidor

#### Scenario: Encerramento offline
- **WHEN** o operador confirma o encerramento sem conexão
- **THEN** o registro fica encerrado localmente, com a foto e os dados guardados na fila para envio posterior

#### Scenario: Encerramento antes do primeiro sync
- **WHEN** o registro foi criado e encerrado offline antes de qualquer envio
- **THEN** o primeiro sync envia o registro completo já encerrado

#### Scenario: Encerramento depois do sync
- **WHEN** o registro já está no servidor aberto e é encerrado
- **THEN** o sync envia o encerramento para o registro existente

#### Scenario: Reenvio do encerramento não duplica
- **WHEN** o mesmo encerramento é enviado duas vezes
- **THEN** o servidor mantém um único encerramento e o aplicativo marca o envio como concluído

#### Scenario: Registro encerrado não é editável
- **WHEN** o registro está encerrado
- **THEN** o aplicativo não oferece edição, novo encerramento nem reabertura

#### Scenario: Valor de encerramento menor que o de abertura
- **WHEN** o valor de encerramento é menor que o de abertura
- **THEN** o aplicativo mostra um aviso de possível leitura errada e mantém o campo editável para correção

#### Scenario: Falha no envio do encerramento mantém pendente
- **WHEN** o envio do encerramento falha
- **THEN** o registro continua encerrado localmente, com a pendência visível e opção de tentar de novo

#### Scenario: Encerramento de outro usuário não aparece
- **WHEN** o registro pertence a outro usuário
- **THEN** a ação Encerrar não aparece para o usuário autenticado

### Requirement: Detalhes do registro

Todo registro, aberto ou encerrado, SHALL exibir a ação “Ver detalhes” no dashboard e no histórico. O modal SHALL ser somente leitura e SHALL mostrar os dados enviados: equipamento (código, modelo e identificação), operador, situação, abertura (data/hora, horímetro e origem), dados de parada, local, combustível e observações; quando encerrado, data/hora, horímetro e origem do encerramento; o aviso de cache, o estado de envio e as fotos disponíveis (visor de abertura, equipamento e visor de encerramento). O modal SHALL seguir o tema claro/escuro escolhido no aplicativo.

#### Scenario: Detalhes de registro encerrado
- **WHEN** o operador toca em Ver detalhes em um registro encerrado
- **THEN** o aplicativo abre um modal somente leitura com os dados de abertura, os dados de encerramento, as origens e as fotos disponíveis

#### Scenario: Detalhes de registro aberto
- **WHEN** o operador toca em Ver detalhes em um registro aberto
- **THEN** o aplicativo abre o modal com os dados de abertura e informa que o encerramento ainda não foi feito

#### Scenario: Detalhes no tema escuro
- **WHEN** o aplicativo está no tema escuro
- **THEN** o modal de detalhes usa as cores escuras do tema, sem fundo branco fixo

### Requirement: Motivo do erro de envio no detalhe

O modal de detalhes SHALL exibir em texto pequeno, logo abaixo do “ID do
registro”, o motivo do erro de envio de abertura e/ou de encerramento quando
houver erro ativo (`sync_status === 'error'` ou `close_sync_status === 'error'`).
A seção Envio SHALL mostrar apenas o estado geral da sincronização, sem repetir
a mensagem do erro. O comportamento vale para o modal aberto pelo dashboard e
pelo histórico.

#### Scenario: Motivo do erro de envio no detalhe
- **WHEN** o operador abre os detalhes de um registro com erro de envio da abertura ou do encerramento
- **THEN** o motivo é exibido em texto pequeno logo abaixo de “ID do registro”, além do estado de envio na seção Envio

#### Scenario: Motivo de abertura e encerramento juntos
- **WHEN** o registro tem erro ativo na abertura e no encerramento
- **THEN** os dois motivos aparecem em linhas pequenas separadas abaixo de “ID do registro”

#### Scenario: Sem erro de envio não mostra motivo
- **WHEN** o registro está sincronizado, pendente ou sem erro ativo, mesmo que tenha texto antigo de tentativa anterior
- **THEN** nenhum motivo de erro é exibido abaixo de “ID do registro”

#### Scenario: Detalhes abertos pelo histórico
- **WHEN** o operador abre os detalhes de um registro com erro a partir da aba Histórico
- **THEN** o motivo do erro aparece abaixo do ID do registro do mesmo modo que no dashboard

### Requirement: Reconciliação do histórico local

Ao consultar o servidor, o aplicativo SHALL reconciliar a cópia local por `client_uuid` e `user_id`, nunca pelo nome do equipamento. Em registro sincronizado, a versão do servidor SHALL prevalecer, inclusive em registro aberto e em qualquer campo alterado no painel. Criação e encerramento locais pendentes SHALL prevalecer até a sincronização, preservando os dados só do aparelho. Registro só do servidor SHALL ser espelhado; cópia sincronizada ausente na faixa consultada SHALL voltar à fila sem `server_id` ou ser removida com `server_id`.

#### Scenario: Encerrado no servidor e aberto no aparelho
- **WHEN** o registro está encerrado no servidor e a cópia local ainda está aberta
- **THEN** o dashboard e o histórico passam a mostrá-lo encerrado, sincronizado e sem a ação Encerrar

#### Scenario: Encerramento local pendente
- **WHEN** o registro foi encerrado no aparelho e ainda não foi sincronizado
- **THEN** a reconciliação preserva o encerramento local, a pendência e a ação de tentar de novo

#### Scenario: Criação local pendente
- **WHEN** o registro foi criado no aparelho e ainda não foi sincronizado
- **THEN** a reconciliação preserva os dados locais, os blobs de foto e o estado pendente, sem sobrescrever com uma versão do servidor nem marcar como sincronizado

#### Scenario: Registro só existe no servidor
- **WHEN** o registro foi criado no painel ou em outro aparelho e não está no IndexedDB
- **THEN** o aplicativo espelha a cópia local e o histórico passa a mostrá-lo junto com os demais da conta

#### Scenario: Cópia local sem id do servidor
- **WHEN** a cópia local está marcada como sincronizada, não tem `server_id` e não aparece na faixa consultada do servidor
- **THEN** o aplicativo a devolve para a fila como pendente, para aparecer no dashboard e ser sincronizada

#### Scenario: Registro devolvido fora da listagem
- **WHEN** o servidor responde à criação ou ao encerramento com o registro em `data` e esse registro não aparece na listagem do servidor (por exemplo, excluído no painel)
- **THEN** o aplicativo grava o `server_id`, mantém o registro sincronizado e não o devolve para a fila como pendente

#### Scenario: Registro apagado no servidor
- **WHEN** a cópia local está sincronizada, tem `server_id` e o registro não existe mais na faixa consultada do servidor
- **THEN** o aplicativo remove a cópia local e o histórico deixa de mostrá-la, sem remover registros sincronizados mais antigos fora da faixa consultada

#### Scenario: Registro aberto atualizado no servidor
- **WHEN** um registro sincronizado e aberto teve situação, local, observações, equipamento ou outro campo alterado no servidor
- **THEN** a cópia local e o histórico passam a mostrar os dados novos do servidor

#### Scenario: Registro encerrado atualizado no servidor
- **WHEN** um registro sincronizado e encerrado teve qualquer campo alterado no servidor, mesmo sem mudar os dados de encerramento
- **THEN** a cópia local e o histórico passam a mostrar os dados novos do servidor

#### Scenario: Servidor sem registros
- **WHEN** a primeira página consultada volta vazia e existem cópias locais sincronizadas sem pendência do usuário
- **THEN** o aplicativo remove essas cópias locais e mantém apenas os registros pendentes

#### Scenario: Mesmo nome de equipamento, registros diferentes
- **WHEN** dois registros usam o mesmo nome de equipamento, mas têm `client_uuid` diferentes
- **THEN** o aplicativo mantém os dois registros separados, sem juntar pelo nome
