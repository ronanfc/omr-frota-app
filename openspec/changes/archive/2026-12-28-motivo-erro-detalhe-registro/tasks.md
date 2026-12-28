## 1. Modal de detalhes

- [x] 1.1 Em `src/components/RecordDetail.vue`, criar o computed `motivosErroEnvio` com `last_error` quando `sync_status === 'error'` e `close_last_error` quando `close_sync_status === 'error'`, remover as linhas de erro da seção Envio (mantendo só o `syncInfo`) e renderizar cada motivo em `<small>` logo abaixo de “ID do registro”. Verificação: `docker compose exec -T pwa npm run typecheck` passa e o template contém `detalhe-erro-envio` depois de `detalhe-auditoria`.
- [x] 1.2 Estilizar `.detalhe-erro-envio` com a cor de erro do tema, quebra de texto e `small` com `0.78rem` no `<style scoped>` do componente. Verificação: `docker compose exec -T pwa npm run build` termina sem erro e o CSS do modal mantém os temas claro/escuro.
- [x] 1.3 Rodar a suíte e a checagem de tipos: `docker compose exec -T pwa npm test` e `docker compose exec -T pwa npm run typecheck`. Verificação: todos os testes e o typecheck passam.

## Workflow follow-up

- Publicar o build do PWA com o componente atualizado e arquivar a change após a revisão.
