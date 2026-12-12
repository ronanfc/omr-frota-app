## 1. Contrato, tipos e cache

- [x] 1.1 Confirmar que as changes irmãs do site estão aplicadas: `encerramento-registro-frota` cobre `POST /api/v1/records` com `lifecycle` (`open`/`closed`), `POST /api/v1/records/{id}/close`, `photo` (visor de abertura), `equipment_photo` (equipamento) e os campos de encerramento; `qrcode-payload-omr-frota` cobre o QR `OMR-FROTA <short_code> - <nome>`; `expor-short-code-api` expõe `short_code` em `GET /api/v1/equipments`; `contrato-encerramento-pwa` trava o contrato de encerramento do app com `FleetPwaClosureContractTest` (criação já encerrada, `/close`, três fotos, origens e `cache_warning`). `POST /api/v1/ocr/hour-meter` e `cache_warning` continuam pendentes de change complementar do site. Verificação: consulta autenticada à API devolve `short_code`; sem o contrato completo, usar fixtures nos testes e registrar o bloqueio das partes pendentes.
- [x] 1.2 Acrescentar `short_code` a `Equipment`; os campos de abertura, encerramento, origem, `equipment_photo_url` e `cache_warning` a `OperationRecord`; e os campos de fila `hour_meter_photo_blob`, `hour_meter_source`, `closing_hour_meter_photo_blob`, `closing_hour_meter_source`, `server_id`, `close_sync_status`, `close_client_uuid`, `equipment_snapshot` e `equipment_cache_at` a `QueuedRecord`/`RecordInput`. Verificação: `docker compose exec pwa npm run typecheck`.
- [x] 1.3 Gravar `equipments_cached_at` no store `settings` quando `loadEquipments` buscar a lista com sucesso. Verificação: `docker compose exec pwa npm test -- equipments`.
- [x] 1.4 Garantir que equipamento em cache antigo, sem `short_code`, não resolve a leitura e cai no fluxo de não localizado. Verificação: teste unitário da resolução com objeto sem o campo.
- [x] 1.5 Confirmar que a base é nova e que não há migração de legado no app nem no site. Verificação: `docker compose exec pwa npm test -- db` confirma que o `DB_VERSION` continua 1 e que não há registros antigos a migrar.

## 2. Leitura do QR e ficha da máquina

- [x] 2.1 Criar `src/qr.ts` com parser do payload `OMR-FROTA <8 hex> - <nome>`: prefixo obrigatório, caixa indiferente, espaços ao redor do hífen, extração dos 8 hex e descarte do nome; o formato antigo com `:` continua aceito; QR sem prefixo é inválido. Cobrir `OMR-FROTA 38A29FD7 - Pérola`, `omr-frota 38a29fd7 - pérola`, `OMR-FROTA 38A29FD7`, `OMR-FROTA:38A29FD7 - Pérola` (legado) e `38A29FD7` (inválido). Verificação: `docker compose exec pwa npm test -- qr`.
- [x] 2.2 Criar `src/equipmentScan.ts` com resolução do token em `cachedEquipments()` comparando com `Equipment.short_code`, atualização da lista quando online, nova tentativa e estados `achado`, `nao_encontrado_online`, `nao_encontrado_offline` e `invalido`. Verificação: `docker compose exec pwa npm test -- equipmentScan`.
- [x] 2.3 Criar o componente de scanner com `BarcodeDetector`, câmera traseira via `getUserMedia`, tratamento de permissão negada e limpeza das tracks. Verificação: `docker compose exec pwa npm run typecheck`.
- [x] 2.4 Integrar a máquina de estados no `NewRecord.vue`: scanner, ficha travada, “Escanear outro”, modo manual e tela central de “Equipamento não localizado”. Verificação: `docker compose exec pwa npm run typecheck`.
- [x] 2.5 Exibir a ficha da máquina com código, nome, tipo, modelo, identificação, última leitura e data do cache, mantendo o equipamento travado. Verificação: teste manual no aparelho.
- [x] 2.6 Reutilizar o formulário atual no modo manual, sem o campo operador e com o `select` de equipamentos em cache. Verificação: teste manual no aparelho.
- [x] 2.7 Antes de criar um novo registro, verificar se já existe registro aberto do mesmo equipamento para o usuário e, se existir, mostrar esse registro com a ação Encerrar em vez de abrir o formulário de abertura. Verificação: `docker compose exec pwa npm test -- equipmentScan` e teste manual.

## 3. Abertura, horímetro e operador

- [x] 3.1 Criar `src/hourMeter.ts` com parser de `00481 h 49`, `00481h49`, `481,49` e `481.49` para `481.49`, validação de número não negativo, comparação com a última leitura e comparação abertura × encerramento. Verificação: `docker compose exec pwa npm test -- hourMeter`.
- [x] 3.2 Adicionar a seção do visor de abertura no formulário: foto obrigatória, campo de valor editável logo abaixo, mensagens de offline e de falha de leitura, e indicador de origem `ocr`/`manual`. Verificação: `docker compose exec pwa npm run typecheck`.
- [x] 3.3 Implementar `ocrHourMeter(blob)` em `src/api.ts` e chamá-lo somente quando online, tanto na abertura quanto no encerramento; preencher o campo com o valor lido e manter a edição livre; tratar 422/erro de rede como falha sem bloquear o formulário. Verificação: `docker compose exec pwa npm test -- api`.
- [x] 3.4 Remover o campo Operador do formulário e gravar `operator_name` com o nome do usuário autenticado no momento da criação. Verificação: teste unitário da montagem do `RecordInput` e `docker compose exec pwa npm run typecheck`.
- [x] 3.5 Impedir o salvamento da abertura sem a foto do visor de abertura e enviar a foto do equipamento e a de abertura. Verificação: teste unitário da validação do formulário e `docker compose exec pwa npm test`.
- [x] 3.6 Descartar a resposta do OCR quando o operador digitar ou trocar a foto durante a leitura, preservando o valor manual e a origem `manual`. Verificação: `docker compose exec pwa npm run typecheck` e teste manual.

## 4. Encerramento do registro

- [x] 4.1 Criar o formulário/modal de encerramento com abertura visível (equipamento, data/hora e leitura inicial), foto obrigatória do visor de encerramento, valor editável, data e hora de encerramento preenchidas com o agora, aviso quando o valor final for menor que o inicial e botão “Encerrar registro”. Verificação: `docker compose exec pwa npm run typecheck`.
- [x] 4.2 Exibir a ação “Encerrar” nos registros abertos do histórico e do dashboard, inclusive quando o registro veio do servidor; a cópia local é importada antes de encerrar. Esconder a ação nos encerrados. Verificação: teste unitário de `ensureLocalRecord` e teste manual no aparelho.
- [x] 4.3 Implementar `closeQueuedRecord` para gravar o encerramento no aparelho (foto, valor, data/hora, origem, `close_client_uuid`), marcar o registro como encerrado localmente e deixar o encerramento pendente de sync. Verificação: `docker compose exec pwa npm test -- queue`.
- [x] 4.4 Implementar `closeRecord` em `src/api.ts` para `POST /api/v1/records/{id}/close`, reutilizando o `close_client_uuid` nos reenvios. Verificação: teste unitário com `fetch` mockado conferindo URL, campos e idempotência.
- [x] 4.5 Garantir a imutabilidade no app: registro encerrado não mostra edição, novo encerramento nem reabertura; a ação Encerrar desaparece. Verificação: teste unitário da regra e teste manual.

## 5. Fila, sync e aviso de cache

- [x] 5.1 Atualizar `queue.ts` e `types.ts` para guardar até três blobs, a origem do horímetro de abertura e de encerramento, o snapshot do equipamento, a data do cache e o estado de criação/encerramento. Verificação: `docker compose exec pwa npm test -- queue`.
- [x] 5.2 Atualizar `sync.ts` para: criar o registro aberto ou já encerrado quando `server_id` é nulo; enviar o encerramento quando `server_id` existe e o encerramento está pendente; não enviar encerramento se a criação falhou; usar `client_uuid`/`close_client_uuid` para não duplicar. Verificação: `docker compose exec pwa npm test -- sync`.
- [x] 5.3 Atualizar `createRecord` para enviar `lifecycle`, `equipment_photo` (foto do equipamento), `photo` (foto do visor de abertura), `hour_meter_source`, e, quando encerrado, `closed_on`, `closed_at`, `closing_hour_meter`, `closing_hour_meter_photo`, `closing_hour_meter_source`, `close_client_uuid`, além de `cache_warning`. Verificação: teste unitário com `fetch` mockado conferindo o `FormData`.
- [x] 5.4 Atualizar a contagem e os chips de pendência para considerar criação e encerramento; exibir `close_last_error` e permitir tentar de novo. Verificação: `docker compose exec pwa npm test -- queue` e teste manual.
- [x] 5.5 Atualizar o sync para, antes de enviar pendentes e quando online, buscar a lista atual, comparar o snapshot e gravar `cache_warning` antes do envio; ignorar `current_hour_meter`; seguir sem aviso se a busca falhar. Verificação: `docker compose exec pwa npm test -- sync`.
- [x] 5.6 Garantir que o `cache_warning` calculado no sync é preservado no registro e não é recalculado depois de sincronizado. Verificação: `docker compose exec pwa npm test -- sync`.
- [x] 5.7 Atualizar a última leitura do equipamento no cache com o maior horímetro registrado (abertura ou encerramento), sem permitir regressão, para a ficha do equipamento não mostrar um valor antigo. Verificação: `docker compose exec pwa npm test -- equipments`.
- [x] 5.8 Reconciliar os registros locais com a lista do servidor ao carregar o dashboard e o histórico: espelhar encerramentos feitos no servidor e preservar encerramentos locais pendentes. Verificação: `docker compose exec pwa npm test -- queue`.
- [x] 5.9 Espelhar no aparelho os registros da conta que só existem no servidor, devolver para a fila cópias sincronizadas sem `server_id` e remover cópias com `server_id` que o servidor não tem mais, limitando a análise à faixa consultada. Verificação: `docker compose exec pwa npm test -- queue`.
- [x] 5.10 Garantir que a reconciliação e a deduplicação usam `client_uuid`/`user_id`, nunca o nome do equipamento; cobrir com teste de dois registros de mesmo nome e UUIDs diferentes. Verificação: `docker compose exec pwa npm test -- queue`.
- [x] 5.11 Validar a leitura de abertura contra a maior leitura conhecida do equipamento, gravar a nota no `cache_warning` na criação e anexá-la ao aviso existente no sync; não revalidar a abertura de um registro que já existe no servidor. Verificação: `docker compose exec pwa npm test -- cacheWarning sync`.

## 6. Histórico, dashboard e CSV

- [x] 6.1 Exibir no histórico e no dashboard o estado aberto/encerrado, a data/hora e a leitura de encerramento, a origem do horímetro de abertura e de encerramento e o aviso de cache desatualizado. Verificação: `docker compose exec pwa npm run typecheck` e teste manual.
- [x] 6.2 Acrescentar ao CSV as colunas de estado, origem da abertura, origem do encerramento, data/hora de encerramento, leitura de encerramento e aviso de cache. Verificação: `docker compose exec pwa npm test -- csv`.
- [x] 6.3 Adicionar a ação “Ver detalhes” aos registros abertos e encerrados e o modal somente leitura com equipamento, operador, abertura, parada, local, combustível, observações, encerramento, origens, aviso de cache, estado de envio e fotos (blobs locais ou URLs do servidor). Verificação: `docker compose exec pwa npm run typecheck`.
- [x] 6.4 Mover os estilos de modal para o CSS global e usar as variáveis do tema para o modal de encerramento e o de detalhes acompanharem o tema claro/escuro. Verificação: `docker compose exec pwa npm run build`.

## 7. Verificação

- [x] 7.1 Rodar a suíte completa: `docker compose exec pwa npm test`.
- [x] 7.2 Rodar a checagem de tipos: `docker compose exec pwa npm run typecheck`.
- [x] 7.3 Rodar o build do PWA: `docker compose exec pwa npm run build`.
- [ ] 7.4 No aparelho, com a change do site aplicada e as etiquetas no formato `OMR-FROTA <8 hex> - <nome>`: ler o QR, conferir a ficha travada, usar “Escanear outro”, simular etiqueta danificada e confirmar o modo manual.
- [ ] 7.5 No aparelho: ler um código que não está no cache com conexão, confirmar a atualização e a nova tentativa; repetir offline e confirmar o aviso e o modo manual.
- [ ] 7.6 No aparelho: com conexão, fotografar o visor de abertura, confirmar o preenchimento do valor pelo OCR e editar o valor; sem conexão, confirmar que a foto é guardada, o OCR não é chamado e o campo abre para digitação com a mensagem.
- [ ] 7.7 No aparelho: salvar sem a foto do visor de abertura e confirmar o bloqueio; salvar com a foto e confirmar que o registro fica aberto, com o `operator_name` do usuário logado e a foto do equipamento quando houver.
- [ ] 7.8 No aparelho: abrir um registro aberto pelo histórico, preencher o encerramento com a foto do visor, o valor e a data/hora, confirmar que o registro fica encerrado e que a ação Encerrar desaparece.
- [ ] 7.9 No aparelho: encerrar sem conexão, confirmar que o registro fica encerrado localmente e pendente; reconectar e confirmar o envio. Repetir o encerramento antes do primeiro sync e confirmar que o primeiro envio leva o registro completo já encerrado.
- [ ] 7.10 No aparelho: simular reenvio do encerramento e confirmar que o servidor mantém um único encerramento; tentar editar ou reabrir um registro encerrado e confirmar que o app não oferece a ação.
- [ ] 7.11 No aparelho: criar registro offline com a lista em cache, alterar/sair da lista no servidor, reconectar e confirmar o `cache_warning` no histórico, no CSV e no painel.
- [ ] 7.12 Verificar no painel do site a foto do equipamento, a foto do visor de abertura, a foto e os dados de encerramento, a origem dos horímetros, o estado aberto/encerrado e o aviso de cache; confirmar que o painel não edita registro encerrado.
- [ ] 7.13 No aparelho: abrir “Ver detalhes” em um registro encerrado e confirmar os dados de abertura/encerramento, as origens, as três fotos disponíveis e o tema claro/escuro; repetir em um registro aberto e confirmar o aviso de que o encerramento ainda não foi feito.
