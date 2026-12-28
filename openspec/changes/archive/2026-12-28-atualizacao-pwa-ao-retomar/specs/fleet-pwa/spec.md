## ADDED Requirements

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
