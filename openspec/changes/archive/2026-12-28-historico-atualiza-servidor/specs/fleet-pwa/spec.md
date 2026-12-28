## MODIFIED Requirements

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
