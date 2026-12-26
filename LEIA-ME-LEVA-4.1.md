# Leva 4.1 — Cobrança mensal em PDF, observação, pontos por fatura

- **Cobrança do mês** (Dívidas › Me devem › pessoa): escolha o mês nas setas. Mostra, por cartão, o que vence no mês (com a parcela, ex.: 3/5), o **saldo de meses anteriores ainda não pago**, os pagamentos recebidos e o **total a pagar**. Botões **PDF para enviar** (abre o compartilhar do celular) e **Texto para WhatsApp**. A lista "Me devem" mostra quanto cada um tem a pagar neste mês.
- **Observação na compra** (ex.: CASAS BAHIA → "pneu"): na compra e na importação. Aparece na fatura, na cobrança e no PDF.
- **Importação em caixa alta**: todos os lançamentos importados ficam em MAIÚSCULAS.
- **Data real da fatura**: a data lida do PDF vale mais que a do cartão (mudou o vencimento de 2 para 14: a fatura de dezembro continua vencendo em 02/12). O pagamento que aparece numa fatura marca a anterior como paga. Para corrigir uma fatura já importada, importe o mesmo PDF de novo ("Nada novo · atualizar datas da fatura").
- **Pontos estimados por fatura**: no cartão, informe *Pontos por dólar* (e, se quiser, o *Dólar dos pontos* que o banco usa). A fatura mostra os pontos estimados e um campo *Creditados* para conferir a diferença.
- **Lista de cartões**: primeiro os que têm valor a pagar, depois os sem valor, e os bloqueados no fim.
- Categoria nova: **Apostas e loterias** (CAIXA LOTERIAS já vem sugerida).
- Fatura vencida sem marcar como paga aparece como "venceu · não paga".

Servidor 1.8.1 (colunas novas no fim de Faturas e Cartoes). **Rodar o setup.** App ?v=13.

**Devolução parcial (adendo):** na compra há o tipo *Estorno / devolução*. Estorno marcado para uma pessoa (importado da fatura ou lançado à mão) abate da dívida dela; se o crédito for maior que o mês, a cobrança mostra "Crédito a favor dela" e ele vai abatendo nas parcelas seguintes.

**Clubes de pontos (adendo):** categoria nova *Clubes de pontos e milhas* (Clube Livelo, Clube Azul/TudoAzul, Smiles, LATAM Pass, ALL Accor, Esfera) — sugerida sozinha na importação. A tela **Mês** ganhou **Gastos por categoria** (faturas que vencem no mês, sem a parte de outras pessoas). Rodar o setup cria a categoria.

**Parte da pessoa em R$ e compra dividida (adendo):** na importação, a parte da pessoa agora se digita em **R$** (ex.: 160,00 de 202,91) ou em %. Em qualquer linha (e na compra) há **Dividir em categorias** (ex.: presentes + vestuário), com aviso do quanto falta; nos gastos por categoria cada parte vai para a sua. Servidor 1.8.2 (coluna `rateio` no fim de Compras) — rodar o setup. App ?v=16.
