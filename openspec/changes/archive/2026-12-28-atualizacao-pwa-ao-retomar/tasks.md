## 1. Verificação de atualização do service worker

- [x] 1.1 Criar `src/updateCheck.ts` com `iniciarVerificacaoAtualizacao` recebendo registro do service worker, intervalo (padrão 30 min), throttle (padrão 60 s), janela e documento opcionais; registrar `visibilitychange` (visível), `focus` e `online`, temporizador periódico, guarda contra consultas sobrepostas, throttle, captura de falhas e retorno de limpeza. Verificação: `docker compose exec -T pwa npm run typecheck` passa.
- [x] 1.2 Criar `src/updateCheck.test.ts` cobrindo gatilhos, visibilidade escondida, throttle, concorrência, falha de rede e limpeza com fake timers e alvos falsos. Verificação: `docker compose exec -T pwa npm test -- updateCheck` passa.
- [x] 1.3 Em `src/main.ts`, usar `onRegisteredSW` do `registerSW` para iniciar a verificação com o registro retornado, guardando a limpeza anterior; manter `immediate: true` e `onOfflineReady`. Verificação: `docker compose exec -T pwa npm run typecheck` passa e `grep -n "iniciarVerificacaoAtualizacao\|onRegisteredSW" src/main.ts` encontra a ligação.
- [x] 1.4 Atualizar o `README.md` com a verificação ao retomar/foco/online e a cada 30 minutos, e com a necessidade de fechar e reabrir uma vez um app instalado antigo após o deploy. Verificação: o trecho documentado confere com `src/updateCheck.ts` e `src/main.ts`.
- [x] 1.5 Rodar a suíte completa, o typecheck e o build local conferido: `docker compose exec -T pwa npm test`, `docker compose exec -T pwa npm run typecheck` e `docker compose exec -T -e VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1 pwa npm run build && docker compose exec -T -e VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1 pwa npm run check:dist`. Verificação: todos passam.

## Workflow follow-up

- Publicar o build do PWA e confirmar em um app instalado que, após um novo deploy, a versão nova aparece ao retomar/focar/voltar a conexão ou em até 30 minutos.
- Arquivar a change após a revisão.
