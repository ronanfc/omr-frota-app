## MODIFIED Requirements

### Requirement: Sincronização com o servidor

O aplicativo SHALL enviar a fila do usuário autenticado ao servidor ao abrir, ao recuperar conexão, ao retomar o app e por ação explícita, sem exigir toque manual; a revalidação de sessão MUST NOT bloquear o envio quando houver token. Cada envio MUST usar o identificador único do registro e gatilhos simultâneos MUST gerar uma rodada, sem duplicatas. Falha de envio SHALL manter o registro pendente, com o motivo visível.

#### Scenario: Fila vazia ao recuperar conexão
- **WHEN** a conexão volta com registros pendentes do usuário autenticado
- **THEN** o aplicativo envia todos automaticamente e os marca como sincronizados, sem exigir o botão Sincronizar

#### Scenario: Revalidação de sessão não bloqueia o envio
- **WHEN** a conexão volta e o aplicativo já possui token do usuário
- **THEN** a fila começa a ser enviada sem aguardar a conclusão da verificação de senha/token

#### Scenario: Sessão aberta offline sem token
- **WHEN** o operador entrou offline, criou um registro pendente e a conexão volta
- **THEN** depois que o login/revalidação online obtiver o token, a fila é sincronizada automaticamente sem ação manual

#### Scenario: Evento de conexão não entregue ao PWA
- **WHEN** o aparelho volta a ter conexão, mas o app estava em segundo plano e não recebeu o evento `online`
- **THEN** ao retomar o app visível ou em foco, e enquanto houver pendências com conexão, o aplicativo dispara a sincronização automática

#### Scenario: Pendências continuam após falha de rede
- **WHEN** uma tentativa automática falha porque o servidor ainda está inalcançável e a conexão permanece disponível
- **THEN** o registro continua pendente com o erro visível e o aplicativo tenta novamente mais tarde, sem exigir clique

#### Scenario: Gatilhos simultâneos não duplicam
- **WHEN** mais de um gatilho de sincronização ocorre ao mesmo tempo, como evento `online`, retomada de foco e temporizador
- **THEN** apenas uma rodada de envio fica em execução e os registros não são duplicados

#### Scenario: Resultado visível e listas atualizadas
- **WHEN** a sincronização automática termina
- **THEN** o contador de pendências, o dashboard e o histórico refletem os registros enviados, com aviso discreto do resultado

#### Scenario: Reenvio não duplica
- **WHEN** o mesmo registro pendente é enviado duas vezes
- **THEN** o servidor mantém um único registro e o aplicativo marca como sincronizado

#### Scenario: Falha mantém pendente
- **WHEN** o envio falha por erro do servidor
- **THEN** o registro continua pendente, com a mensagem de erro visível e opção de tentar de novo

#### Scenario: Registro de outro usuário não é enviado
- **WHEN** o aparelho tem registros pendentes de um usuário anterior
- **THEN** a sincronização do usuário atual ignora esses registros e os mantém no aparelho
