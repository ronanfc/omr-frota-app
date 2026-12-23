# Spec Delta

## ADDED Requirements

### Requirement: Mostrar e ocultar a senha no login

O campo de senha da tela de login SHALL iniciar oculto (`type="password"`) e
SHALL oferecer um botão para alternar entre mostrar e ocultar a senha sem
apagar o valor digitado. O botão SHALL ter rótulo acessível “Mostrar senha” ou
“Ocultar senha” conforme o estado e MUST NOT enviar o formulário ao ser
pressionado.

#### Scenario: Senha começa oculta
- **WHEN** o operador abre a tela de login
- **THEN** o campo de senha está oculto e o botão informa “Mostrar senha”

#### Scenario: Mostrar a senha
- **WHEN** o operador digita a senha e pressiona o botão “Mostrar senha”
- **THEN** o campo passa a exibir o texto digitado e o botão informa “Ocultar senha”

#### Scenario: Ocultar a senha novamente
- **WHEN** o operador pressiona o botão “Ocultar senha”
- **THEN** o campo volta a ocultar o texto e o botão informa “Mostrar senha”, mantendo o valor digitado

#### Scenario: Toggle não envia o formulário
- **WHEN** o operador pressiona o botão de mostrar ou ocultar a senha
- **THEN** o formulário de login não é enviado e o login offline continua funcionando normalmente
