# Leva 9 — Notificações do banco e SMS → Caixa de entrada

O celular manda cada notificação do banco (compra aprovada, Pix, débito, estorno) e os SMS para o servidor.
Elas ficam na **Caixa de entrada** esperando você lançar. Assim nada do dia passa sem ser lançado.

## No app
- Mês: aviso "📥 N lançamentos esperando você"; o botão + mostra uma bolinha com o número.
- Caixa de entrada: cada item com tipo, loja, valor, cartão/conta (pelo final do cartão ou pelo banco).
  - **Lançar** abre a compra/despesa/receita já preenchida (valor, data, loja, cartão ou conta, categoria sugerida).
    Ao salvar, sai da caixa sozinha.
  - **Ignorar**; "Ignorar todas" (dois toques); "voltar" desfaz.
  - Se já existe lançamento parecido (mesmo valor, até 2 dias): "Já lancei".
- O e-mail da manhã lista o que ficou esperando desde ontem.
- Mais › "📥 Capturar notificações do celular": endereço com a sua chave, passo a passo do MacroDroid
  (Android) e Atalhos (iPhone, só SMS), e um campo para **colar/testar** uma notificação.

## O que é descartado
Código de verificação, propaganda, fatura fechada, pagamento de fatura, compra recusada, saldo.
A mesma compra chegando 2× (push + SMS) em até 10 min entra uma vez só.

## Segurança
A chave é gerada no servidor (Propriedade CAPTURA_CHAVES) e aparece só no app. Ela só permite
pôr itens na sua caixa, não ler nada. "Gerar nova chave" invalida a antiga. Limite de 300 por dia.
Cada usuário tem a sua chave e a sua caixa.

## Atualizar
1. Trocar Code.gs e Engine.gs.
2. Rodar `setup` uma vez (cria a aba Capturas).
3. Implantar › Gerenciar implantações › lápis › Nova versão
   (o acesso deve continuar "Qualquer pessoa", como já está).
4. GitHub (já enviado).
5. No celular, seguir Mais › Capturar notificações.
