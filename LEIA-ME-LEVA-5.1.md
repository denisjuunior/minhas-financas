# Leva 5.1 — Mais bancos no extrato + fatura Porto Seguro

**Extratos que o app lê agora** (todos conferidos com os PDFs reais de dezembro, que ficam só no computador):
- **Santander**: extrato do app e consolidado.
- **Bradesco**: extrato do celular. O PDF mostra o saldo sem sinal, e o app descobre sozinho quando está negativo.
- **Banco do Brasil**: o saldo do dia e o Rende Fácil não viram gasto.
- **Mercado Pago**: junta a descrição quebrada em duas linhas.
- **Wise**: um PDF por moeda (BRL, USD, GBP, EUR, ARS). Grava o saldo de cada moeda na conta Wise e os lançamentos na moeda deles. No Mês, o valor é convertido pela cotação.
- **Caixa**: o PDF é só uma imagem, sem texto. O app avisa para atualizar o saldo à mão.

**A conta** é achada pelo número ou, se não houver número, pelo nome do banco (por exemplo, a única conta "Wise").

**Pagamento de cartão**: qualquer saída com o mesmo valor, ao centavo, de uma fatura vira "Pagamento de fatura" daquele cartão (boleto, PIX ou PIX QR).

**Outras sugestões automáticas:**
- Empréstimo do Mercado Pago → parcela de empréstimo
- Cofrinho → entre minhas contas
- Saldo da conta salário → salário

**Fatura Porto Seguro**: leitor novo, que confere com o total da fatura.

Servidor 1.12.0: coluna `movimentos.moeda`.
Testes: `node --test tests/*.test.js` e `python3 tests/ui_test_leva5.py`. Os dados dos testes são fictícios.
