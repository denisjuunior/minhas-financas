# Leva 5 — Extrato da conta (PDF)

**Bancos › Contas › Importar extrato (PDF)**, ou mande o PDF pelo **Compartilhar › Minhas Finanças** (o app vê se é extrato ou fatura).

- Lê o **Santander** nos dois modelos: o extrato do app e o consolidado mensal.
- **Confere**: saldo inicial + movimentos = saldo final.
- **Trava**: só entra o que tem data a partir do *Início do controle* (Mais). Com 12/2026, entra a partir de 01/12/2026.
- Lê a conta pelo número; se não achar, você escolhe.
- Cada linha tem um **"O que é"**:
  - **Gasto**: categoria, nome fantasia, IR e observação. Conta no Mês, nas categorias, na busca e no IR.
  - **Pagamento de fatura**: o app acha o cartão pelo valor e marca a fatura como paga. Não conta de novo.
  - **Entre minhas contas**: o app sugere quando o nome é o seu. Depósito em dinheiro também cai aqui.
  - **Pessoa**: PIX recebido vira "recebi" e abate a dívida da pessoa. PIX enviado vira "emprestei".
  - **Parcela de empréstimo** e **Salário**: já estão contados em outro lugar.
  - **Receita**: entra no "Entra" do mês.
  - **Estorno**: Méliuz e cashback caem aqui.
- **Aprende** pelo nome da contraparte: no próximo extrato já vem classificado.
- Atualiza o **saldo da conta** com o saldo final.
- Mandar o mesmo extrato de novo não duplica nada.
- O **Mês** passa a mostrar "Gastos nas contas" no Comprometido. As despesas lançadas à mão fora do cartão também entram ali.

Servidor 1.11.0: nova aba **Movimentos**; colunas novas `regras.mov_tipo` e `importacoes.conta_id`.
Testes: `node --test tests/*.test.js` e `python3 tests/ui_test_leva5.py`. Para conferir os extratos reais: `node tests/conferir_extratos.js extratos`.
