## Why

Hoje o operador escolhe o equipamento numa lista, digita o horímetro e cria um registro que já nasce completo. O trabalho tem início e fim: o registro precisa ficar aberto durante a operação e ser encerrado com a leitura final do horímetro, para medir o período trabalhado e impedir alteração depois do encerramento. A etiqueta QR identifica a máquina sem digitação; o OCR do visor reduz o erro de leitura nas duas pontas.

## What Changes

- Cada equipamento passa a ter um código curto único de 8 hex (`short_code`), impresso em QR no formato de texto puro `OMR-FROTA <8 hex> - <nome>` (por exemplo, `OMR-FROTA 38A29FD7 - Pérola`). O app resolve o código na lista de equipamentos em cache e continua aceitando o formato antigo com `:`. **Depende de contrato novo na API do site.**
- A aba Novo registro começa pela leitura do QR. Ao ler, o app mostra a ficha da máquina (código, nome, tipo, modelo e última leitura) e trava o equipamento. Se a leitura falhar, oferece o cadastro manual atual. Se o código não for encontrado, atualiza a lista quando online e tenta de novo; offline, avisa que precisa de conexão; se persistir, mostra uma tela central de “Equipamento não localizado” com a opção de criar manualmente.
- O campo Operador sai do formulário. O registro grava o nome do usuário autenticado no momento da criação; o payload continua enviando `operator_name`.
- **O registro passa a nascer aberto.** O lançamento grava a abertura: equipamento, data e hora de abertura, horímetro de abertura com foto de close do visor, situação, parada, local, abastecimento, observações e foto do equipamento. O registro fica aberto até o encerramento.
- **O encerramento é uma ação do registro aberto.** Um botão “Encerrar” no histórico (e no dashboard quando o registro estiver no aparelho) abre o formulário de encerramento, que exige uma nova foto de close do visor, o valor do horímetro de encerramento e a data e hora de encerramento. O valor é editável, com o mesmo OCR online e digitação manual do horímetro de abertura. Ao confirmar, o registro fica encerrado e não pode mais ser editado nem reaberto no app.
- O horímetro de abertura e o de encerramento usam o mesmo fluxo: foto obrigatória, OCR free no servidor quando online, campo editável e origem `ocr`/`manual`. Offline, a foto é guardada e o campo abre para digitação com aviso.
- O registro passa a ter até três fotos: equipamento (opcional), visor de abertura (obrigatória) e visor de encerramento (obrigatória no encerramento).
- Se já existir um registro aberto do mesmo equipamento para o usuário, a leitura do QR retoma esse registro com a ação “Encerrar” em vez de criar outro.
- O cache de equipamentos ganha data e snapshot por registro. No sync, antes de enviar, o app compara o snapshot com a lista nova e anexa `cache_warning` ao registro quando a máquina mudou ou saiu da lista.
- **BREAKING** no formulário e no ciclo do registro: o campo Operador deixa de existir, a foto do visor de abertura é obrigatória e o registro só termina com o encerramento; depois de encerrado, não é editável.
- **Depende de contrato novo na API do site** para `short_code` na listagem de equipamentos, `POST /api/v1/ocr/hour-meter`, `POST /api/v1/records` criando registro aberto ou já encerrado, `POST /api/v1/records/{id}/close`, e os campos `photo` (foto do visor de abertura), `equipment_photo` (foto do equipamento), `hour_meter_source`, `closed_on`, `closed_at`, `closing_hour_meter`, `closing_hour_meter_photo`, `closing_hour_meter_source`, `close_client_uuid` e `cache_warning`. A mudança correspondente é no store `../omr-site/openspec`.

## Capabilities

### New Capabilities

-

### Modified Capabilities

- `fleet-pwa`: novos requisitos de identificação do equipamento por QR, ficha travada, fallback manual e tela de não localizado, abertura e encerramento do registro, horímetro de abertura e encerramento por foto com OCR online, operador derivado do login, até três fotos e aviso de cache desatualizado no sync.

## Impact

- `src/screens/NewRecord.vue`, `src/screens/History.vue`, `src/screens/Dashboard.vue`, `src/types.ts`, `src/queue.ts`, `src/sync.ts`, `src/api.ts`, `src/equipments.ts`, `src/db.ts` (timestamp do cache) e `src/csv.ts`.
- Novo fluxo/tela de encerramento com foto do visor, valor, data/hora e a ação “Encerrar” nos registros abertos.
- Novos módulos para interpretar o payload do QR, resolver o token no cache, comparar o snapshot do equipamento e reutilizar o parser do horímetro na abertura e no encerramento; testes com Vitest.
- API: `short_code`, endpoint de OCR, criação aberta, endpoint de encerramento, terceira foto, campos de encerramento e `cache_warning` vêm do site. O app não ganha dependência de OCR; o OCR é free e roda no servidor.
- Câmera: permissão no PWA; `BarcodeDetector` nativo com fallback a decidir no design, com versão verificada no npm.
- Fila offline: passa a guardar até três blobs por registro (equipamento, visor de abertura e visor de encerramento) e o estado de envio da criação e do encerramento.
- Offline: leitura de QR, abertura, encerramento e digitação manual do horímetro funcionam offline; OCR exige conexão.
- Base nova: não há registros antigos no app nem no site; não há migração de legado.
- Site: a change irmã `../omr-site/openspec/changes/encerramento-registro-frota` cobre o encerramento (campos finais, endpoint `POST /api/v1/records/{id}/close`, criação já encerrada, painel e a foto do visor de abertura em `photo_path`). A change `qrcode-payload-omr-frota` cobre a etiqueta `OMR-FROTA <short_code> - <nome>`; a change `expor-short-code-api` expõe `short_code` na listagem. OCR, foto do equipamento e `cache_warning` continuam pendentes em outra change do site.

## Fora de escopo

- OCR offline no aparelho.
- Geração e impressão da etiqueta QR e cadastro de equipamentos no app; isso fica no site.
- Reabrir ou editar um registro encerrado.
- Encerramento por outro usuário que não o dono do registro.
- Encerramento de registro criado em outro aparelho que não tenha o registro local.
- Mais de três fotos por registro.
- OCR de outros campos além do horímetro.
- Geolocalização, notificações push, assinatura digital e relatórios gerenciais.
- Implementar o lado do site nesta change; ele terá a própria change.
