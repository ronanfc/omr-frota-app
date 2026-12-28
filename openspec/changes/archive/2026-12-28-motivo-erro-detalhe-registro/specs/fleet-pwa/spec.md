## ADDED Requirements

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
