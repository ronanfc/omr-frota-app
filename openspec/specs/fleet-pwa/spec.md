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

#### Scenario: Endereço padrão é a própria origem
- **WHEN** o aplicativo roda a partir de `/frota/` no mesmo servidor do site
- **THEN** a API é usada na própria origem (`/api/v1`), sem endereço fixo embutido no código e sem campo de endereço na tela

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

A aba Novo registro SHALL conter os mesmos campos do MVP: equipamento, data, horário, nome do operador, horímetro/quilometragem, situação, local/obra, abastecimento, observações e foto. O bloco de parada SHALL aparecer apenas para situações de parada, tornando obrigatórios data, hora e motivo. Data, horário da parada e horário do registro SHALL abrir preenchidos com a data e hora atuais. A lista de equipamentos SHALL ser carregada do servidor, mantida em cache para uso offline e apresentada apenas como opção de formulário, sem edição no aplicativo.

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
- **THEN** o formulário de Novo registro oferece os equipamentos guardados no aparelho

#### Scenario: Cadastro não é editável no app
- **WHEN** o operador precisa corrigir modelo, identificação ou horímetro de um equipamento
- **THEN** o aplicativo não oferece essa edição; a correção é feita no painel do site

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

A aba Histórico SHALL listar os registros do aparelho pertencentes ao usuário autenticado, do mais recente para o mais antigo, com equipamento, data, hora, operador, leitura, local, situação e dados de parada, exibindo o estado de sincronização. SHALL permitir exportar os registros desse usuário em CSV.

#### Scenario: Histórico vazio
- **WHEN** não há registros do usuário autenticado no aparelho
- **THEN** a aba mostra a mensagem de nenhum registro salvo

#### Scenario: Exportação CSV
- **WHEN** o operador toca em Exportar CSV
- **THEN** o arquivo é baixado com separador ponto e vírgula e codificação compatível com o Excel em português

#### Scenario: Registro pendente aparece no histórico
- **WHEN** existe um registro ainda não sincronizado do usuário autenticado
- **THEN** o histórico o exibe com o rótulo de pendente

#### Scenario: Histórico não mistura operadores
- **WHEN** o aparelho já foi usado por outro usuário
- **THEN** o histórico mostra apenas os registros do usuário autenticado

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
