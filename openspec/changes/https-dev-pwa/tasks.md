## 1. Servidor de desenvolvimento HTTPS

- [x] 1.1 Configurar `server.https` em `frota-app/vite.config.ts` lendo `/certs/omr-dev-key.pem` e `/certs/omr-dev.pem`
- [x] 1.2 Incluir o IP da rede local em `server.allowedHosts`, além de `localhost` e `127.0.0.1`
- [x] 1.3 Trocar o proxy `/api` de `http://nginx` para `https://nginx`, mantendo a validação de certificado pela CA local
- [x] 1.4 Recriar o container com `docker compose up -d --force-recreate pwa` e confirmar em `docker compose logs pwa` que o Vite subiu em HTTPS
- [ ] 1.5 Confirmar que `https://<ip>:5174/frota/` responde sem erro de certificado quando a CA está instalada no aparelho

## 2. Testes automatizados

- [x] 2.1 Rodar `docker compose exec pwa npm run test` e confirmar a suíte verde
- [x] 2.2 Confirmar que os testes cobrem `apiBaseUrl()` relativo (`/api/v1`), garantindo mesma origem sob HTTPS

## 3. Build e instalação nos aparelhos

- [x] 3.1 Rodar `docker compose exec pwa npm run build` e conferir que `omr-site/public/frota/index.html` foi gerado
- [ ] 3.2 Gerar o certificado e instalar a CA no Android; abrir `https://<ip>/frota/`, instalar o aplicativo e abrir em tela cheia
- [ ] 3.3 Instalar o perfil da CA e habilitar confiança total no iPhone; abrir `https://<ip>/frota/` no Safari e adicionar à tela de início
- [ ] 3.4 Abrir `http://<ip>/frota/` e confirmar o redirecionamento para HTTPS e que a instalação não é oferecida
- [ ] 3.5 Remover a CA do aparelho de teste e confirmar que o navegador exibe aviso e não oferece instalação

## 4. Documentação

- [x] 4.1 Atualizar `frota-app/README.md` com os endereços HTTPS de desenvolvimento e de build, e o roteiro de instalação em Android e iPhone
- [x] 4.2 Atualizar o `context` de `frota-app/openspec/config.yaml` para registrar o contexto seguro no desenvolvimento
