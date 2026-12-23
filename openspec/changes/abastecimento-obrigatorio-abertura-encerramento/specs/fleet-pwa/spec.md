# Spec Delta

## ADDED Requirements

### Requirement: Pergunta obrigatória de abastecimento

Depois de validar o formulário de abertura ou de encerramento, o aplicativo SHALL exibir um modal bloqueante perguntando “Necessita de abastecimento?” com as opções Sim e Não. O registro MUST NOT ser criado nem encerrado antes da confirmação. O modal SHALL ter Confirmar habilitado só após a resposta e Cancelar, que volta à tela sem salvar, e MUST NOT fechar por X, clique fora ou Escape. O campo de litros é opcional e só aparece quando a resposta for Sim.

#### Scenario: Modal após clicar em Abrir registro
- **WHEN** o operador preenche um formulário de abertura válido e clica em Abrir registro
- **THEN** o modal “Necessita de abastecimento?” é exibido e nenhum registro é criado ainda

#### Scenario: Cancelar abertura não cria registro
- **WHEN** o operador clica em Cancelar no modal da abertura
- **THEN** o modal fecha, o formulário de abertura mantém os dados preenchidos e nenhum registro é criado

#### Scenario: Modal após clicar em Encerrar registro
- **WHEN** o operador preenche os dados finais válidos e clica em Encerrar registro
- **THEN** o modal “Necessita de abastecimento?” é exibido e o registro continua aberto até a confirmação

#### Scenario: Cancelar encerramento não encerra registro
- **WHEN** o operador clica em Cancelar no modal do encerramento
- **THEN** o modal fecha, o formulário de encerramento mantém os dados preenchidos e o registro continua aberto

#### Scenario: Confirmar exige Sim ou Não
- **WHEN** o operador ainda não escolheu Sim nem Não
- **THEN** o botão Confirmar fica desabilitado e o registro não é criado nem encerrado

#### Scenario: Modal não fecha por fora
- **WHEN** o operador pressiona Escape, toca fora da caixa ou procura um botão de fechar
- **THEN** o modal permanece aberto e não há botão X

#### Scenario: Litros aparecem somente quando a resposta é Sim
- **WHEN** o operador escolhe Sim
- **THEN** o campo “Abastecimento (litros)” opcional aparece no modal e pode ficar em branco

#### Scenario: Resposta Não oculta os litros
- **WHEN** o operador escolhe Não
- **THEN** o campo de litros não aparece e a resposta é salva com litros nulos

#### Scenario: Pergunta vale para todos os equipamentos
- **WHEN** o operador cria ou encerra registro de máquina ou de caminhão
- **THEN** a mesma pergunta obrigatória de abastecimento é exibida

### Requirement: Respostas independentes de abastecimento no registro

O registro SHALL guardar duas respostas independentes: `needs_refueling` com `fuel_liters` na abertura e `closing_needs_refueling` com `closing_fuel_liters` no encerramento. As respostas SHALL ser booleanos obrigatórios no momento correspondente; `false` MUST ser enviado como resposta explícita. Os litros SHALL ser opcionais e nulos quando a resposta for Não ou quando não forem informados.

#### Scenario: Abertura com resposta Sim
- **WHEN** o operador responde Sim na abertura e informa 12,5 litros
- **THEN** o registro guarda a resposta de abertura verdadeira e os litros 12,5

#### Scenario: Abertura com resposta Não
- **WHEN** o operador responde Não na abertura
- **THEN** o registro guarda a resposta de abertura falsa e os litros da abertura nulos

#### Scenario: Abertura Sim com litros em branco
- **WHEN** o operador responde Sim na abertura e deixa os litros em branco
- **THEN** o registro guarda a resposta de abertura verdadeira e os litros da abertura nulos

#### Scenario: Encerramento independente da abertura
- **WHEN** o registro teve resposta Sim na abertura e o operador responde Não no encerramento
- **THEN** a resposta e os litros de abertura permanecem e a resposta de encerramento é falsa com litros de encerramento nulos

#### Scenario: Encerramento com resposta Sim
- **WHEN** o operador responde Sim no encerramento e informa 8 litros
- **THEN** o registro guarda a resposta de encerramento verdadeira e os litros de encerramento 8

### Requirement: Abastecimento na fila offline e sincronização

A fila offline SHALL preservar as duas respostas de abastecimento e seus litros no aparelho, inclusive quando a resposta for Não. A sincronização SHALL enviar os campos na criação aberta, na criação já encerrada com `lifecycle=closed` e no encerramento de registro existente, e MUST NOT descartar a resposta `false`.

#### Scenario: Abertura offline preserva a resposta
- **WHEN** o operador cria um registro sem conexão e responde Sim ou Não no modal
- **THEN** o registro pendente no aparelho guarda a resposta e os litros da abertura

#### Scenario: Encerramento offline preserva a resposta
- **WHEN** o operador encerra um registro sem conexão e responde Sim ou Não no modal
- **THEN** o encerramento pendente no aparelho guarda a resposta e os litros do encerramento

#### Scenario: Sync de criação aberta envia a resposta
- **WHEN** um registro aberto pendente é sincronizado
- **THEN** o envio inclui `needs_refueling` e `fuel_liters` da abertura, inclusive quando a resposta é `false`

#### Scenario: Sync de criação já encerrada envia as duas respostas
- **WHEN** um registro foi criado e encerrado offline antes do primeiro sync
- **THEN** o envio com `lifecycle=closed` inclui as respostas e os litros da abertura e do encerramento

#### Scenario: Sync de encerramento envia a resposta do encerramento
- **WHEN** um registro já sincronizado é encerrado e o encerramento é enviado
- **THEN** o envio inclui `closing_needs_refueling` e `closing_fuel_liters`, sem alterar a resposta da abertura

## MODIFIED Requirements

### Requirement: Lançamento do registro

A aba Novo registro SHALL conter: identificação do equipamento por leitura de QR (ou seleção manual após falha de leitura), data e horário de abertura, horímetro/quilometragem de abertura com foto de close do visor, situação, local/obra, observações e foto do equipamento. O campo de abastecimento MUST NOT ficar no formulário: a pergunta obrigatória de abastecimento SHALL aparecer em modal depois do clique em Abrir registro, conforme requisito próprio. O nome do operador MUST ser o do usuário autenticado e não SHALL ser um campo do formulário. Ao salvar, o registro SHALL ser criado aberto e SHALL permanecer aberto até o encerramento. O bloco de parada SHALL aparecer apenas para situações de parada, tornando obrigatórios data, hora e motivo. Data, horário da parada e horário de abertura SHALL abrir preenchidos com a data e hora atuais. A lista de equipamentos SHALL ser carregada do servidor, mantida em cache para uso offline e apresentada apenas como opção de formulário, sem edição no aplicativo.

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
- **WHEN** o operador salva o lançamento completo depois de responder à pergunta de abastecimento
- **THEN** o registro é criado aberto, com a leitura de abertura, e aparece no histórico com a ação Encerrar

#### Scenario: Fotos do registro
- **WHEN** o operador salva a abertura
- **THEN** o registro leva a foto obrigatória do visor de abertura e, se houver, a foto do equipamento; a foto do visor de encerramento é adicionada no encerramento

#### Scenario: Formulário não tem campo de abastecimento
- **WHEN** o formulário de Novo registro é exibido
- **THEN** não há campo de abastecimento no formulário; a pergunta e os litros ficam no modal após clicar em Abrir registro

### Requirement: Histórico e exportação CSV

A aba Histórico SHALL listar os registros do aparelho pertencentes ao usuário autenticado, do mais recente para o mais antigo, com equipamento, data e hora de abertura, operador, leitura de abertura, estado aberto/encerrado, origem do horímetro de abertura e de encerramento, data e hora de encerramento, leitura de encerramento, local, situação operacional, dados de parada e aviso de cache desatualizado, exibindo o estado de sincronização. Nos registros abertos, SHALL exibir a ação Encerrar. SHALL permitir exportar os registros desse usuário em CSV, incluindo as respostas de abastecimento da abertura e do encerramento e os respectivos litros.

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

#### Scenario: Abastecimento no CSV
- **WHEN** o operador exporta registros com respostas de abastecimento na abertura e no encerramento
- **THEN** o CSV traz colunas com Sim/Não e os litros de cada momento, inclusive quando a resposta é Não

### Requirement: Encerramento do registro

Todo registro criado no aplicativo SHALL nascer aberto e SHALL permanecer aberto até que o operador o encerre. O registro aberto SHALL exibir a ação “Encerrar” no histórico e no dashboard, inclusive quando o registro veio do servidor e não está na fila local do aparelho; nesse caso o aplicativo SHALL importar uma cópia local antes de enfileirar o encerramento. A ação SHALL abrir o formulário de encerramento, que SHALL exigir uma nova foto de close do visor, o valor do horímetro de encerramento e a data e hora de encerramento. O valor e a foto de encerramento SHALL seguir o mesmo fluxo de OCR online e digitação manual do horímetro de abertura, com campo editável. O aplicativo SHALL comparar o valor de encerramento com o de abertura; se for menor, SHALL avisar e manter o campo editável. Ao clicar em Encerrar registro, o aplicativo SHALL exibir o modal obrigatório de abastecimento e só SHALL encerrar o registro depois da confirmação da resposta. Ao confirmar, o registro SHALL ficar encerrado e não SHALL poder ser editado nem reaberto no aplicativo. Sem conexão, o aplicativo SHALL gravar os dados, a foto e a resposta de abastecimento do encerramento no aparelho, marcar o registro como encerrado localmente e enfileirar o encerramento para envio.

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

#### Scenario: Encerramento exige resposta de abastecimento
- **WHEN** o operador preenche os dados finais e clica em Encerrar registro
- **THEN** o modal obrigatório de abastecimento aparece e o encerramento só é gravado depois de escolher Sim ou Não e confirmar

#### Scenario: Encerramento online
- **WHEN** o operador confirma o encerramento com conexão
- **THEN** o registro fica encerrado, a ação Encerrar desaparece e o encerramento é enviado ao servidor

#### Scenario: Encerramento offline
- **WHEN** o operador confirma o encerramento sem conexão
- **THEN** o registro fica encerrado localmente, com a foto, os dados e a resposta de abastecimento guardados na fila para envio posterior

#### Scenario: Encerramento antes do primeiro sync
- **WHEN** o registro foi criado e encerrado offline antes de qualquer envio
- **THEN** o primeiro sync envia o registro completo já encerrado, com as duas respostas de abastecimento

#### Scenario: Encerramento depois do sync
- **WHEN** o registro já está no servidor aberto e é encerrado
- **THEN** o sync envia o encerramento com a resposta de abastecimento para o registro existente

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

Todo registro, aberto ou encerrado, SHALL exibir a ação “Ver detalhes” no dashboard e no histórico. O modal SHALL ser somente leitura e SHALL mostrar os dados enviados: equipamento (código, modelo e identificação), operador, situação, abertura (data/hora, horímetro, origem, necessidade de abastecimento e litros), dados de parada, local e observações; quando encerrado, data/hora, horímetro, origem, necessidade de abastecimento e litros do encerramento; o aviso de cache, o estado de envio e as fotos disponíveis (visor de abertura, equipamento e visor de encerramento). O modal SHALL seguir o tema claro/escuro escolhido no aplicativo.

#### Scenario: Detalhes de registro encerrado
- **WHEN** o operador toca em Ver detalhes em um registro encerrado
- **THEN** o aplicativo abre um modal somente leitura com os dados de abertura, os dados de encerramento, as origens, as respostas de abastecimento e as fotos disponíveis

#### Scenario: Detalhes de registro aberto
- **WHEN** o operador toca em Ver detalhes em um registro aberto
- **THEN** o aplicativo abre o modal com os dados de abertura, incluindo a resposta de abastecimento, e informa que o encerramento ainda não foi feito

#### Scenario: Detalhes no tema escuro
- **WHEN** o aplicativo está no tema escuro
- **THEN** o modal de detalhes usa as cores escuras do tema, sem fundo branco fixo

#### Scenario: Detalhes mostram abastecimento dos dois momentos
- **WHEN** o registro está encerrado e tem respostas de abastecimento na abertura e no encerramento
- **THEN** o modal mostra Sim ou Não e os litros de cada momento, separadamente, exibindo “Não informado” quando os litros forem nulos
