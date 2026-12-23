# Tasks

## 1. Campo de senha com visualizar/ocultar

- [x] 1.1 Atualizar `src/screens/Login.vue` com `senhaVisivel`, alternância `type="password"`/`type="text"`, botão `type="button"` com rótulos acessíveis “Mostrar senha”/“Ocultar senha”, `aria-pressed` e ícones SVG inline, mantendo o valor digitado e o submit intactos. Verificação: `docker compose exec -T pwa npm run typecheck` passa e `grep -n "Mostrar senha\|Ocultar senha\|senhaVisivel" src/screens/Login.vue` encontra os estados.
- [x] 1.2 Adicionar em `src/styles.css` os estilos de `.campo > label`, `.campo-senha`, input com espaço à direita e botão com alvo de toque e foco visível. Verificação: `docker compose exec -T pwa npm run build` passa e o CSS contém as regras do campo de senha.
- [x] 1.3 Atualizar o `README.md` mencionando que o login permite mostrar/ocultar a senha. Verificação: `grep -n "Mostrar senha\|mostrar.*senha\|visualizar.*senha" README.md` encontra a orientação.

## 2. Verificação automatizada e build

- [x] 2.1 Rodar a suíte completa e a checagem de tipos: `docker compose exec -T pwa npm test` e `docker compose exec -T pwa npm run typecheck`. Verificação: todos os testes e o typecheck terminam sem erro.
- [x] 2.2 Rodar o build local com a API configurada e conferir o artefato: `docker compose exec -T -e VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1 pwa npm run build` e `docker compose exec -T -e VITE_API_BASE_URL=https://omrconstrutora.localhost/api/v1 pwa npm run check:dist`. Verificação: build e checagem terminam sem erro e o bundle contém os rótulos de mostrar/ocultar senha.

## Workflow follow-up

- Arquivar a change depois de concluir as tarefas e a revisão do projeto.
