# Leva 12.1 — compra parcelada pela notificação

- "EM 6 X" (Bradesco), "em 3x", "parcelado em 6 vezes": a compra já abre com as parcelas, e a caixa mostra "em 6x".
- O valor do aviso é tratado como o total da compra.
- A loja sai sem o "EM 6 X" e sem a cidade do fim (SMS do Bradesco).
- Vale também para o que já está na caixa (o app relê o texto).

Servidor (opcional, para os novos avisos já chegarem limpos): gas/Engine.gs → clasp push --force → Nova versão.
