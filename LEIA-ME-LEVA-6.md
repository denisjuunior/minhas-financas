# Leva 6 — Investimentos, "dar de presente" e reajuste de recorrente

## Investimentos (Bancos › Investimentos)
- **Aplicações:** Tesouro (Selic, IPCA+, Prefixado), CDB, LCI/LCA, LC, poupança e caixinha, com banco/corretora, rentabilidade (ex.: 110% CDI), taxa estimada, vencimento e liquidez.
- **Movimentos:** **Aplicar**, **Resgatar** e **Atualizar saldo** (o saldo que aparece no banco, à mão ou pelo extrato).
- **De quem é o dinheiro:** cada aplicação ou resgate diz se o dinheiro é seu ou de outra pessoa (ex.: o seu avô). O app calcula a parte de cada um no saldo, já com o rendimento, na proporção do que cada um aplicou. O dinheiro dos outros aparece separado e **não entra na sua meta**.
- **Extrato:** o novo tipo **"Aplicação / resgate"** liga a linha à aplicação e ao dono. O app sugere esse tipo quando a descrição fala em aplicação, CDB, Tesouro ou resgate.
- **Plano até dez/2027 (ajustável):**
  - meta de patrimônio;
  - quanto da sobra de cada mês vai para investimento (100% por padrão);
  - taxa de referência (padrão: 13,75% a.a., a Selic de dez/2026).
- **Previsão mês a mês:** a sobra prevista de cada mês, sem os meses no vermelho, é aplicada e rende pela taxa das suas aplicações. O plano mostra:
  - o patrimônio previsto em dez/2027 e a porcentagem da meta;
  - os aportes e o rendimento previstos;
  - o mês a partir do qual você não fecha mais nenhum mês no vermelho.

## Dar de presente (não cobrar)
- Na pessoa: botão **"Dar de presente"** e, na cobrança do mês, **"Não cobrar <mês> (vira presente)"**, que já vem com o valor do mês.
- O valor sai da dívida dela e vira gasto seu na categoria escolhida (Presentes, por padrão). A cobrança, o PDF e o WhatsApp mostram "Presente (não cobrei)".
- **Rodízio:** quando é a vez de alguém e você não quer cobrar, use o botão **"Não cobrar"** na lista de Rodízios.

## Recorrentes: reajuste
- Na recorrente, **"+ Reajuste"**: novo valor e o mês a partir do qual ele vale. Os meses anteriores ficam com o valor antigo, e a previsão e o "Lançar" usam o valor certo de cada mês.

Servidor 1.16.0:
- abas novas **Investimentos** e **Investimentos_Movimentos**;
- colunas novas: `movimentos.investimento_id`, `movimentos.invest_dono`, `pessoa_lanc.categoria_id` e `recorrentes.reajustes`;
- tipo novo de lançamento da pessoa: `perdoei`.

Testes:
- `node --test tests/*.test.js`
- `python3 tests/ui_test_leva6.py`
