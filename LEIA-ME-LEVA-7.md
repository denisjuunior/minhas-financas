# Minhas Finanças — Leva 7 (vários usuários, cada um com a sua planilha)

## Como funciona
- **Sua conta** (e-mails de `EMAILS_PERMITIDOS`) continua com a planilha de sempre. Nada muda nos seus dados.
- Cada **usuário incluído** ganha **uma planilha e uma pasta só dele** em `Minhas Finanças › Usuários › <Nome> (<e-mail>)`, na sua pasta do Drive. O app abre só a planilha de quem entrou: ele não vê a sua, e pelo app você não vê a dele.
- **Só o dono** (o 1º e-mail de `EMAILS_PERMITIDOS`, ou `DONO_EMAIL`) inclui, bloqueia ou desbloqueia, em **Mais › Usuários**. Usuário não consegue dar acesso a ninguém: o servidor recusa.
- **Bloquear** tira o acesso na hora. Os dados ficam guardados e voltam se você desbloquear.
- **Mesmo aparelho, outra conta:** ao entrar com outro e-mail, o que estava guardado no aparelho é apagado antes de sincronizar. Ao **Sair**, também.
- **Só na sua conta:** integração com o Minhas Milhas e tarefas no Google Tasks (iriam para as suas contas). Para o usuário, esses botões nem aparecem.
- **Para todos:** lembrete diário por e-mail (cada um recebe o seu), cotações automáticas, leitura de PDF pela IA (usa a sua chave Gemini) e anexos (na pasta dele).

## Para atualizar
1. Troque o **Code.gs** (o Engine.gs não mudou).
2. Rode o **setup** uma vez (opcional agora; daqui pra frente ele atualiza a sua planilha e a de cada usuário).
3. Implantar → Gerenciar implantações → lápis → **Nova versão**.
4. **Google Cloud:** se a tela de consentimento OAuth do projeto estiver **"Em teste"**, inclua o e-mail do amigo em *Usuários de teste* (APIs e serviços › Tela de consentimento OAuth). Sem isso o Google não deixa ele entrar.

## Incluir alguém
**Mais › Usuários › + Usuário** → nome e e-mail da conta Google → **Incluir**. Mande o endereço do app para a pessoa; ela entra com o Google dela e começa do zero.

## Importante
As planilhas dos usuários ficam no **seu** Drive, porque o servidor roda na sua conta. Pelo app ninguém vê o dado do outro, mas você, como dono do Drive, conseguiria abrir a planilha dele pelo Drive. Para privacidade total, a pessoa precisaria de uma cópia própria do sistema, na conta Google dela.

## Testes
```
node --test tests/*.test.js     # 140
python tests/ui_test_leva7.py   # 13 (+ todas as anteriores)
```
Servidor `1.18.0` · app `API_MIN 1.18.0` · cache `mf-v34`.
