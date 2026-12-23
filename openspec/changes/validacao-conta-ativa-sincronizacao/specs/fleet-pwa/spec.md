## ADDED Requirements

### Requirement: Conta inativa ou removida na criação e sincronização

Ao criar um registro ou sincronizar a fila, o aplicativo SHALL validar a sessão contra a API e, se o usuário autenticado tiver sido desativado ou removido, SHALL tratar a resposta como erro de conta inativa, interromper a rodada e preservar os registros pendentes. O aplicativo SHALL exibir um modal global informando que o usuário não está mais ativo e, ao fechá-lo, encerrar a sessão local e voltar ao login.

#### Scenario: Usuário desativado ao sincronizar
- **WHEN** o operador sincroniza a fila e a API responde 401 com a mensagem de conta desativada
- **THEN** a rodada é interrompida, os registros continuam pendentes no aparelho e o modal “Usuário não está mais ativo” é exibido

#### Scenario: Usuário removido ao criar registro
- **WHEN** o operador salva um registro e o envio à API falha com 401 porque o usuário não existe mais
- **THEN** o aplicativo trata como conta inativa, mantém o registro na fila e mostra o modal de usuário não ativo

#### Scenario: Modal global em qualquer tela
- **WHEN** o erro de conta inativa é detectado enquanto o operador está no dashboard, histórico, novo registro ou ajustes
- **THEN** o modal aparece sobre a tela atual, bloqueando a interação até ser fechado

#### Scenario: Fechar o modal preserva a fila
- **WHEN** o operador fecha o modal de usuário não ativo
- **THEN** a sessão e as credenciais locais são apagadas, o app volta ao login e os registros pendentes permanecem no aparelho

#### Scenario: Falha comum não abre o modal de conta inativa
- **WHEN** a criação ou sincronização falha por falta de internet, erro 5xx ou validação de campos
- **THEN** o aplicativo mantém o tratamento atual de erro e não exibe o modal de usuário não ativo

#### Scenario: Sincronização automática respeita a conta inativa
- **WHEN** uma sincronização automática detecta que a conta foi desativada ou removida
- **THEN** ela para de tentar reenviar com aquele token, marca o motivo da conta inativa e aciona o mesmo modal sem duplicar registros

#### Scenario: Novo login de outro usuário não envia fila alheia
- **WHEN** depois de fechar o modal outro operador ativo entra no mesmo aparelho
- **THEN** a fila do operador inativo continua guardada e não é enviada com o token do novo usuário
