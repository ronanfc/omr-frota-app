## Context

Ver `proposal.md` para a motivação. O estado atual que molda o desenho:

- O formulário de Novo registro (`src/screens/NewRecord.vue`) escolhe o equipamento num `select`, digita o operador e o horímetro manualmente e anexa uma foto opcional. O registro nasce completo.
- A lista de equipamentos já é baixada, guardada no IndexedDB (`equipments`) e usada offline. Não há data de atualização do cache.
- A fila (`records`) guarda um `photo_blob` e envia multipart por `createRecord` em `src/api.ts`.
- O sync (`src/sync.ts`) só envia registros; não atualiza a lista de equipamentos.
- A API `/api/v1` é especificada no store `../omr-site/openspec`. Esta mudança depende de contrato novo lá.

Contrato necessário do site (a change irmã `../omr-site/openspec/changes/encerramento-registro-frota` cobre o encerramento; `qrcode-payload-omr-frota` cobre o payload do QR; `expor-short-code-api` expõe `short_code`; OCR, foto do equipamento e `cache_warning` continuam pendentes):

| Necessidade | Contrato |
|---|---|
| Identificar a máquina | `GET /api/v1/equipments` devolve `short_code` (8 hex); o QR gerado no site usa `OMR-FROTA <short_code> - <nome>` |
| Ler o visor | `POST /api/v1/ocr/hour-meter` recebe `photo` e devolve `hour_meter`, `raw_text`, `confidence` |
| Criar abertura ou registro já encerrado | `POST /api/v1/records` aceita `lifecycle` (`open`/`closed`), `photo` (visor de abertura), `equipment_photo` (equipamento), `hour_meter_source`, e, quando `closed`, os campos de encerramento |
| Encerrar um registro existente | `POST /api/v1/records/{id}/close` recebe `close_client_uuid`, `closed_on`, `closed_at`, `closing_hour_meter`, `closing_hour_meter_photo` e `closing_hour_meter_source` |
| Exibir o ciclo | `GET /api/v1/records` devolve `closed_on`, `closed_at`, `closing_hour_meter`, `photo_url` (abertura), `equipment_photo_url`, `closing_hour_meter_photo_url`, `hour_meter_source`, `closing_hour_meter_source` e `cache_warning` |

## Goals / Non-Goals

**Goals:**

- Identificar o equipamento lendo o QR, sem digitação, com o cadastro travado.
- Criar o registro aberto e encerrá-lo com uma segunda leitura do visor e a data/hora final.
- Manter o app utilizável sem conexão: QR pelo cache, abertura e encerramento locais, digitação manual do horímetro.
- Preencher o horímetro de abertura e de encerramento com OCR free sempre que possível, sem travar o campo.
- Remover o campo operador e usar o usuário autenticado.
- Registrar até três fotos por lançamento (equipamento, visor de abertura e visor de encerramento).
- Impedir edição depois do encerramento.
- Sinalizar no registro quando o cache de equipamentos estava desatualizado.

**Non-Goals:**

- Implementar o endpoint de OCR, a etiqueta QR, a criação aberta ou o encerramento no site (change irmã).
- OCR offline ou biblioteca de OCR no bundle do PWA.
- Reabrir ou editar registro encerrado.
- Encerrar registro criado em outro aparelho que não tenha o registro local.
- Mais de três fotos por registro.
- Alterar o cadastro de equipamentos no app.

## Decisions

### 1. QR com token opaco de 8 hex, não o codinome

O QR carrega o texto puro `OMR-FROTA <8 hex> - <nome>` (por exemplo, `OMR-FROTA 38A29FD7 - Pérola`). O prefixo `OMR-FROTA ` é obrigatório; o formato antigo com `:` também é aceito para etiquetas já impressas. QR sem prefixo é tratado como falha de leitura. O app aceita caixa indiferente e espaços ao redor do hífen, extrai os 8 hex seguintes, ignora o nome (informativo) e normaliza para maiúsculas para resolver contra `Equipment.short_code` no cache. Não há compatibilidade com o formato antigo de duas linhas nem com código puro.

- **Por quê:** o `short_code` é o identificador estável da máquina; o nome no payload serve apenas para leitura humana e não participa da resolução. O prefixo evita confundir com QR aleatório.
- **Impressão:** o site deve tratar o `short_code` como imutável depois da criação e avisar que alterar o nome exige reimprimir a etiqueta.
- **Alternativas descartadas:** codinome (quebra ao renomear, acentos), `id` numérico (enumerável, muda se o cadastro for recriado), URL (amarra a etiqueta ao domínio).

### 2. Scanner com `BarcodeDetector` nativo e modo manual como fallback

O componente de scanner usa `BarcodeDetector` com `formats: ['qr_code']` e `getUserMedia` com câmera traseira. Se a API não existir, a permissão for negada ou a leitura falhar, o app cai no modo manual.

- **Por quê:** é API nativa do Chrome Android (alvo do PWA), sem dependência nova e sem peso no bundle.
- **Alternativa descartada:** biblioteca de QR no bundle (exigiria versão verificada e aumentaria o app). Se o spike em aparelhos reais mostrar falha do `BarcodeDetector`, a biblioteca de fallback será escolhida com versão verificada e registrada em nova decisão.

### 3. OCR free no servidor, online apenas

O app envia a foto do visor para `POST /api/v1/ocr/hour-meter`. O servidor roda Tesseract + modelo `7seg` (ambos Apache-2.0), recorta a faixa do visor e devolve só as horas antes do `H` (`00481 H49` → `481`), o texto bruto e a confiança. Sem conexão, o app não chama o OCR. O mesmo fluxo serve à abertura e ao encerramento. A resposta do OCR é descartada se o operador digitar enquanto a leitura está em andamento; a edição manual sempre vence.

- **Por quê:** é free, não coloca ~15 MB de modelo no PWA, usa a CPU do servidor e o campo já fica editável para o fallback offline.
- **Alternativas descartadas:** `tesseract.js` no aparelho (offline, mas pesado e com o mesmo risco de precisão em LCD), OCR em nuvem (pago ou free tier com limite, API key e dependência de internet), OCR pago.
- **Tentativas:** o endpoint tenta até 3 variações de pré-processamento na mesma foto (original, cinza/contraste, invertida). Se nenhuma ler, devolve falha; o campo já está aberto. O operador pode tirar outra foto e repetir.

### 4. Campo do horímetro sempre editável

O OCR apenas preenche o campo; o operador confere, corrige ou digita. Não há estado de campo travado nem bloqueio após 3 falhas.

- **Por quê:** OCR de display LCD tem risco real de erro; um campo travado com leitura errada é pior do que um campo editável com foto de evidência.
- **Alternativa descartada:** travar após confirmação (mais seguro contra edição, mas arriscado com OCR imperfeito).

### 5. Operador derivado da sessão

O campo sai do formulário. No salvamento, `operator_name = props.user.name.trim()`. O valor é congelado no registro na criação, não no sync.

- **Por quê:** o registro já pertence ao `user_id` autenticado; pedir o nome duplica a informação e permite inconsistência.
- **Alternativa descartada:** manter o campo como sugestão editável (não é o que o operador pediu e reabre a inconsistência).

### 6. Ciclo aberto/encerrado com encerramento imutável

O lançamento cria o registro com `lifecycle = open`. O registro só termina quando o operador confirma o encerramento, que grava uma segunda foto do visor, o horímetro final e a data/hora final. Depois disso, o registro é imutável no app.

- **Por quê:** o trabalho tem início e fim; o encerramento mede o período e a leitura final, e a imutabilidade protege o histórico.
- **Alternativas descartadas:** manter o registro único e completo (não mede o fim); criar dois registros separados, um de abertura e outro de encerramento (perde o vínculo e duplica o formulário); editar o registro aberto antes de fechar (o app não tem edição de registro e ampliaria o escopo).

### 7. Até três fotos no mesmo multipart

A fila guarda `photo_blob` (equipamento, opcional), `hour_meter_photo_blob` (visor de abertura, obrigatório) e `closing_hour_meter_photo_blob` (visor de encerramento, obrigatório no encerramento). No envio, o campo `photo` é a foto do visor de abertura; `equipment_photo` é a foto do equipamento; e `closing_hour_meter_photo` é a do encerramento. Na resposta, `photo_url` é a abertura, `equipment_photo_url` é o equipamento e `closing_hour_meter_photo_url` é o encerramento.

- **Por quê:** cada foto tem um papel distinto e a do encerramento é a evidência da leitura final.
- **Alternativa descartada:** reutilizar a foto de abertura no encerramento (não prova a leitura final).

### 8. Fila e sync com duas etapas: criação e encerramento

O registro local passa a ter:

- `server_id`: preenchido depois que a criação é confirmada pelo servidor;
- `sync_status` da criação (`pending`/`synced`/`error`) e `close_sync_status` do encerramento (`none`/`pending`/`synced`/`error`);
- `close_client_uuid` gerado no encerramento, para idempotência.

O sync, para cada registro pendente:

1. se `server_id` é nulo, envia `POST /records` com `lifecycle = open` ou `closed`; se já estava encerrado, manda o bloco de encerramento junto e marca criação e encerramento como sincronizados;
2. se `server_id` existe, o registro está encerrado e o encerramento está pendente, envia `POST /records/{id}/close`;
3. reenvios usam o mesmo `client_uuid`/`close_client_uuid` e não duplicam.

Se a criação falhar, o encerramento não é enviado. Se o encerramento falhar, o registro continua encerrado localmente, com `close_last_error` visível e opção de tentar de novo.

- **Por quê:** o registro pode ser criado, encerrado e sincronizado em ordens diferentes por causa do offline. O estado explícito evita perder o encerramento ou enviá-lo antes da criação.
- **Alternativa descartada:** enviar tudo em um único PUT a cada mudança (o servidor precisaria aceitar atualização de registro, o que abre edição depois do encerramento).

### 9. Snapshot do equipamento e aviso no sync

Cada registro guarda `equipment_snapshot` (código, tipo, modelo, identificação, ativo) e `equipment_cache_at`. No sync, antes de enviar:

1. se online, busca a lista atual e atualiza o cache;
2. compara o snapshot com o item atual por `equipment_id`;
3. se o item sumiu ou mudou identidade, grava `cache_warning` no registro;
4. se o registro ainda não existe no servidor e a abertura é menor que `current_hour_meter`, anexa ao mesmo `cache_warning` a nota com as duas leituras;
5. envia.

A comparação da identidade ignora `current_hour_meter`, mas a leitura de abertura é validada contra ele. A nota também é gravada na criação local quando o valor é menor que a leitura conhecida no cache; o sync apenas confirma/completa o aviso. Se a busca da lista falhar, o envio continua mantendo o aviso que já tiver sido gravado na criação.

- **Por quê:** o registro já foi criado; o aviso precisa ser calculado antes do envio, senão não há como anexá-lo depois. O snapshot e a nota local sobrevivem a uma atualização de cache feita por outra tela. Validar a abertura na criação e no sync cobre o operador que digitou offline e só descobriu a divergência quando voltou a conexão.
- **Alternativa descartada:** comparar o cache antigo com o novo (uma atualização de tela pode apagar o cache antigo), ou usar `updated_at` para a identidade (o horímetro muda a cada registro e geraria aviso falso). O horímetro é tratado à parte, só quando a abertura é menor que a referência.

### 10. Estado do Novo registro e da tela de encerramento

`NewRecord.vue` passa a ter um estado explícito:

```
scanner → lendo → achado → formulário travado
              ↘ falhou → manual
              ↘ não achou → atualizando → achado
                                       ↘ não achou → tela central
                                                       ├─ atualizar e tentar
                                                       └─ manual
```

Antes de abrir o formulário, o app verifica se o usuário já tem um registro aberto para o equipamento; se tiver, mostra o registro aberto com a ação “Encerrar” em vez de criar outro.

O encerramento é um formulário/modal próprio, aberto pelo botão do histórico (e do dashboard quando o registro estiver local). Ele mostra a abertura (equipamento, data/hora, leitura inicial) e pede a foto do visor final, o valor e a data/hora final. Ao confirmar, grava no aparelho, fecha o formulário e atualiza a lista.

### 11. IndexedDB e data do cache

- `Equipment` ganha `short_code`.
- `loadEquipments` grava `equipments_cached_at` no store `settings` a cada busca bem-sucedida.
- A fila ganha os campos do ciclo: encerramento, origem, snapshot, cache, `server_id`, `close_sync_status` e `close_client_uuid`.
- A base é nova: não há registros antigos no app nem no site. O `DB_VERSION` continua 1; não há migração de legado.
- Um cache antigo sem `short_code` simplesmente não resolve o QR até a próxima atualização online.

### 12. Módulos e testes

Para testar sem depender da câmera/OCR real, a lógica sai dos componentes:

- `src/qr.ts`: parser do payload.
- `src/equipmentScan.ts`: resolução do token no cache, tentativa online, estados e detecção de registro aberto.
- `src/hourMeter.ts`: parser do valor (`00481 h 49` → `481.49`), validação contra a última leitura e comparação abertura × encerramento.
- `src/cacheWarning.ts`: comparação snapshot × lista atual e texto do aviso.
- `src/api.ts`: `ocrHourMeter(blob)`, `createRecord` com `lifecycle`, `closeRecord` e os campos novos.
- Testes com Vitest/fake-indexeddb para parser, resolução, comparação, enfileiramento, encerramento, fila e sync; câmera e OCR real ficam na verificação manual.

### 13. Encerrar registro vindo do servidor e ver detalhes

O dashboard pode listar registros que não estão na fila local (criados em outro aparelho ou após reinstalar o PWA). Antes de abrir o encerramento, `ensureLocalRecord` grava uma cópia com `server_id`, `sync_status: synced` e `close_sync_status: none`; o encerramento segue a fila normal e o sync chama `/records/{id}/close`. Um encerramento local pendente vence a versão aberta do servidor no `mergeDashboard`, para o cartão já aparecer como encerrado. O botão “Ver detalhes” abre `RecordDetail.vue`, somente leitura, com os dados e as fotos (blobs locais ou URLs do servidor); os estilos de modal ficam globais para seguir o tema claro/escuro. A última leitura do equipamento no cache também acompanha o maior horímetro registrado (abertura ou encerramento), para a ficha não mostrar um valor antigo. Ao carregar o dashboard e o histórico, `reconcileServerRecords` espelha no aparelho os registros da conta que só existem no servidor, preserva encerramentos locais pendentes, devolve para a fila cópias sincronizadas sem `server_id` (a criação não chegou) e remove cópias com `server_id` que o servidor não tem mais (apagadas no painel). O vínculo é sempre por `client_uuid`/`user_id`, nunca pelo nome do equipamento.

## Riscos e trade-offs

- **Precisão do OCR em LCD** → o servidor tenta 3 variações, o campo é editável, a foto fica no registro e o painel pode corrigir. Não há garantia de leitura exata; a conferência é visual.
- **OCR exige conexão** → offline o operador digita; aceito explicitamente. Alternativa `tesseract.js` no app foi descartada pelo peso e pelo mesmo risco de precisão.
- **CPU do servidor com OCR** → endpoint autenticado, com rate limit e timeout, uma linha por imagem. Alternativa de OCR em nuvem foi descartada por custo/limite e dependência externa.
- **`BarcodeDetector` indisponível** → modo manual. Alternativa de biblioteca no bundle fica para um spike, se necessário, com versão verificada.
- **Duplo upload da foto do visor** (OCR e registro) → aceito para simplificar; alternativa de armazenamento temporário com token foi descartada pela limpeza e pelo acoplamento.
- **Aviso de cache best-effort** → se a lista não puder ser buscada no sync, o registro é enviado sem aviso. Alternativa de bloquear o envio até buscar a lista foi descartada: o registro é mais importante.
- **Até três fotos por registro** → aumenta o uso do IndexedDB e o multipart; as imagens são comprimidas antes de enfileirar.
- **Encerramento offline** → o registro fica encerrado localmente antes de o servidor saber; se o aparelho for perdido antes do sync, o encerramento se perde. Alternativa de exigir conexão para encerrar foi descartada porque o app é offline-first.
- **Encerramento antes da criação no servidor** → o primeiro sync envia o registro completo já encerrado, e não uma criação seguida de encerramento. O servidor nunca vê esse registro aberto, mas o histórico de abertura/encerramento está preservado.
- **Idempotência do encerramento** → `close_client_uuid` no servidor; reenvio devolve o mesmo encerramento. Alternativa de confiar só no id do registro foi descartada porque um reenvio com dados diferentes poderia sobrescrever.
- **Imutabilidade depois do encerramento** → o app esconde a ação e o servidor precisa recusar edição/novo encerramento divergente. O painel do site também deve bloquear a edição; isso fica na change irmã.
- **Registro aberto duplicado** → o app retoma o registro local aberto do mesmo equipamento; o servidor deve reforçar a regra para o caso de outro aparelho. O dashboard importa a cópia do servidor com `ensureLocalRecord` e permite encerrar também o registro criado em outro aparelho; a importação é idempotente por `client_uuid`.
- **Etiqueta impressa × codinome renomeado** → o `short_code` não muda; o nome impresso pode ficar antigo. O site deve tratar o código como imutável e avisar sobre reimpressão.
- **Colisão de 8 hex** → a geração no site precisa tentar de novo; o app só valida o formato.

## Migration Plan

1. **Site primeiro:** publicar `short_code` na API (change `expor-short-code-api`), o QR `OMR-FROTA <short_code> - <nome>` (change `qrcode-payload-omr-frota`), o endpoint de OCR, a criação com `lifecycle`, o endpoint de encerramento e os campos novos. O app sempre envia `lifecycle`; não há clientes antigos. O default `open` do site é apenas uma rede de segurança para um cliente que omita o campo.
2. **Etiquetas:** gerar e imprimir após o deploy do site.
3. **App:** publicar a nova versão; no primeiro carregamento online a lista ganha `short_code`. A base é nova, sem migração de registros antigos.
4. **Rollback:** não há versão anterior em produção; se houver registros abertos, encerrá-los antes de voltar. O site aceita o app novo criando registros abertos ou já encerrados.
5. **Sem migração destrutiva:** os campos novos são aditivos.

## Open Questions

- Se o `BarcodeDetector` falhar em algum Android real, qual biblioteca de fallback usar? A resposta não muda as specs nem o fluxo (o manual continua), e a versão será verificada antes de adicionar.
- Exibir a confiança numérica do OCR ao operador ou apenas a dica “confira”? Pode ficar para o ajuste fino da interface.
