## ADDED Requirements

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

### Requirement: Reconciliação do histórico local

O aplicativo SHALL reconciliar a cópia local de cada registro com a lista do servidor ao carregar o dashboard e o histórico. Quando o registro estiver encerrado no servidor, o histórico local SHALL refletir o encerramento, com a data, a leitura e a origem finais, e SHALL NOT oferecer a ação Encerrar novamente. Um encerramento local ainda pendente de envio SHALL prevalecer até a sincronização; o servidor SHALL NOT desfazer o encerramento local pendente. O aplicativo SHALL espelhar no aparelho os registros do usuário que só existem no servidor, para o histórico mostrar a mesma conta do dashboard. Uma cópia local marcada como sincronizada que não existir no servidor SHALL voltar para a fila quando não tiver `server_id` (a criação não chegou ao servidor) e SHALL ser removida quando tiver `server_id` (registro apagado no servidor), limitando a análise à faixa de registros consultada. O vínculo dos registros SHALL ser por `client_uuid` e `user_id`, nunca pelo nome do equipamento.

#### Scenario: Encerrado no servidor e aberto no aparelho
- **WHEN** o registro está encerrado no servidor e a cópia local ainda está aberta
- **THEN** o dashboard e o histórico passam a mostrá-lo encerrado, sincronizado e sem a ação Encerrar

#### Scenario: Encerramento local pendente
- **WHEN** o registro foi encerrado no aparelho e ainda não foi sincronizado
- **THEN** a reconciliação preserva o encerramento local, a pendência e a ação de tentar de novo

#### Scenario: Registro só existe no servidor
- **WHEN** o registro foi criado no painel ou em outro aparelho e não está no IndexedDB
- **THEN** o aplicativo espelha a cópia local e o histórico passa a mostrá-lo junto com os demais da conta

#### Scenario: Cópia local sem id do servidor
- **WHEN** a cópia local está marcada como sincronizada, não tem `server_id` e não aparece no servidor
- **THEN** o aplicativo a devolve para a fila como pendente, para aparecer no dashboard e ser sincronizada

#### Scenario: Registro apagado no servidor
- **WHEN** a cópia local está sincronizada, tem `server_id` e o registro não existe mais na lista do servidor
- **THEN** o aplicativo remove a cópia local e o histórico deixa de mostrá-la

#### Scenario: Mesmo nome de equipamento, registros diferentes
- **WHEN** dois registros usam o mesmo nome de equipamento, mas têm `client_uuid` diferentes
- **THEN** o aplicativo mantém os dois registros separados, sem juntar pelo nome

## MODIFIED Requirements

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

### Requirement: Histórico e exportação CSV

A aba Histórico SHALL listar os registros do aparelho pertencentes ao usuário autenticado, do mais recente para o mais antigo, com equipamento, data e hora de abertura, operador, leitura de abertura, estado aberto/encerrado, origem do horímetro de abertura e de encerramento, data e hora de encerramento, leitura de encerramento, local, situação operacional, dados de parada e aviso de cache desatualizado, exibindo o estado de sincronização. Nos registros abertos, SHALL exibir a ação Encerrar. SHALL permitir exportar os registros desse usuário em CSV.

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
