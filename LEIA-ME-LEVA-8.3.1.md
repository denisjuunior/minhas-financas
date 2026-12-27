# Leva 8.3.1 — Lançamento importado vira compra recorrente

- Na fatura, toque no lançamento (ex.: NETFLIX) › "🔁 É recorrente (vem todo mês)".
  Ele vira recorrente: mesmo cartão, mesmo dia, mesmo valor e categoria, até você cancelar.
- A partir daí ele aparece nas próximas faturas como **prevista** (🔁, em itálico), igual às parcelas
  já aparecem em jan, fev…, e entra no total da fatura e no Comprometido do mês.
- Quando a fatura seguinte for importada e a cobrança vier, a prevista some sozinha (não duplica).
- Na compra marcada aparece "Recorrente todo dia X · ver ou cancelar" (abre a recorrente:
  valor, reajuste, cancelamento).
- Se já existir uma recorrente com a mesma loja, a compra só é ligada a ela.
- Previstas só aparecem em fatura ainda aberta (as fechadas ficam como o banco mandou).

## Atualizar
1. Trocar Engine.gs (Code.gs não mudou).
2. Não precisa rodar o setup.
3. Implantar › Gerenciar implantações › lápis › Nova versão.
4. GitHub (já enviado).
