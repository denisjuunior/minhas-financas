# Leva 10.2 — E-mails em HTML, conta a pagar parcelada com tarefas, parcelas ajustáveis na compra

## E-mails mais chamativos
- Lembrete diário em HTML: cabeçalho verde com o total, faixa vermelha para as vencidas, blocos
  Vencidas / Vencem hoje / Próximos dias (data em destaque, "venceu há N dias"), o que espera na
  Caixa de entrada e o botão "Abrir o Minhas Finanças". O assunto já diz quantas venceram.
- O resumo semanal (segunda) também ficou em HTML: entrou x saiu, maiores saídas, o que vence e
  barras do freio de gastos.
- Endereço do botão: Propriedade APP_URL (se não existir, usa o do GitHub Pages).

## Conta a pagar parcelada
- Nova conta a pagar › Parcelas (2× a 48×) e "O valor digitado é: o total | de cada parcela".
  Prévia com as datas (mesmo dia de cada mês; fim de mês respeitado).
- Cria uma conta por parcela, "IPVA 2027 (1/3)", "(2/3)"… e, marcando a opção, **uma tarefa no Google
  para cada vencimento** (todas numa chamada só).

## Compra com parcelas ajustadas
- Compra parcelada › "Ajustar o valor das parcelas": um campo por parcela. Mude a 1ª (taxa de embarque)
  ou os centavos que o banco cobra diferente; a última se ajusta sozinha e o app confere a soma.
- As faturas, o limite e o resto do app usam esses valores.

## Atualizar
1. Trocar Code.gs e Engine.gs.
2. Rodar `setup` (colunas novas: parcelas_valores em Compras; grupo_id, parcela_n, parcela_de em Contas a pagar).
3. Implantar › Gerenciar implantações › lápis › Nova versão.
4. GitHub (já enviado).
