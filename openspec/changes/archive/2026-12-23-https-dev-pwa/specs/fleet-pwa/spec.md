## ADDED Requirements

### Requirement: Contexto seguro na rede local

O aplicativo SHALL ser servido por HTTPS para que o service worker seja
registrado e a instalação esteja disponível, tanto no servidor de
desenvolvimento quanto no build publicado pelo site. A instalação SHALL
funcionar em Android e em iPhone quando a autoridade certificadora local
estiver confiável no aparelho.

#### Scenario: Instalação em Android pela rede local
- **WHEN** o operador abre `https://<ip>/frota/` no Chrome do Android com a
  autoridade certificadora local instalada
- **THEN** o service worker é registrado e o navegador oferece instalar o
  aplicativo

#### Scenario: Instalação em iPhone pela rede local
- **WHEN** o operador abre `https://<ip>/frota/` no Safari do iPhone com o
  perfil da autoridade certificadora instalado e confiável
- **THEN** o aplicativo abre em tela cheia e pode ser adicionado à tela de
  início

#### Scenario: Acesso por HTTP
- **WHEN** o operador abre o aplicativo por `http://<ip>/frota/`
- **THEN** o navegador não registra o service worker, não oferece instalação e
  o servidor redireciona para HTTPS

#### Scenario: Certificado não confiável no aparelho
- **WHEN** o operador abre o endereço HTTPS sem a autoridade certificadora
  local instalada ou sem confiança total habilitada
- **THEN** o navegador exibe aviso de certificado e a instalação do aplicativo
  não é oferecida
