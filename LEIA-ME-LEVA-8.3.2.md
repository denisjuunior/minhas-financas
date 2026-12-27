# Leva 8.3.2 — Cartão inativo/cancelado e trava de fatura importada 2×

## Cartão inativo e cancelado
- No cadastro do cartão, "Situação": Ativo · Inativo · Cancelado (cancelado pede a data).
- Bancos › Cartões: etiqueta "inativo" (cinza) ou "cancelado" (vermelha). Os que não têm nada a pagar
  vão para a seção "Inativos e cancelados", no fim. Cancelado com parcelas ainda a vencer continua
  em cima, com a etiqueta, até a última parcela.
- Inativo e cancelado não aparecem para lançar compra nem para importar fatura.
- Fica igual no Minhas Milhas (vale quem mudou por último).

## Fatura importada duas vezes
- Já existia: cada linha igual (cartão, data, descrição, parcela, valor) é reconhecida e não entra de novo.
- Novo: se a fatura daquele cartão/mês já foi importada, aparece no topo "Esta fatura já foi importada
  em dd/mm". Se sobrar alguma linha que não bateu, o botão pede confirmação (dois toques).
- Desfazer a importação (Últimos lançamentos) libera a fatura para importar de novo, sem aviso.

## Atualizar
1. Trocar Code.gs e Engine.gs.
2. Rodar `setup` uma vez (coluna nova "inativo" em Cartões).
3. Implantar › Gerenciar implantações › lápis › Nova versão.
4. GitHub (já enviado).
