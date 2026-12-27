# Minhas Finanças — Leva 7.1 (últimos lançamentos, cancelar e desfazer importação)

## O que veio

| Onde | O que faz |
|---|---|
| **Mais › Últimos lançamentos** (também no **+ Lançar**) | Tudo o que entrou, do mais recente para o mais antigo e agrupado pelo dia em que foi lançado: cartão, despesa paga, receita, extrato e pessoas. Filtros: Todos · Cartão · Contas · Receitas · Pessoas · Lançados à mão · Importados. Tocar no lançamento abre para editar (cartão, despesa, receita) |
| **✕ Cancelar lançamento** | Toque duas vezes. No extrato, leva junto o que a linha criou: recebimento/empréstimo da pessoa, aporte/resgate do investimento e a fatura marcada como paga, que volta a "não paga" |
| **Importações › Desfazer** | Toque duas vezes. Cancela tudo o que aquela importação trouxe. Fatura: as compras. Extrato: os movimentos e o que eles criaram, e **o saldo da conta volta ao que era antes**. A importação fica marcada como "desfeita" |

## Observações
- Extratos importados **antes desta leva** não guardaram o saldo anterior: ao desfazer, os lançamentos saem, mas confira o saldo da conta à mão.
- Na fatura, o vencimento registrado e a fatura anterior marcada como paga pela importação continuam como estão.

## Para atualizar
1. Troque o **Code.gs**.
2. Rode o **setup** (2 colunas novas na aba Importacoes, inclusive nas planilhas dos usuários).
3. Crie **Nova versão**.

## Testes
```
node --test tests/*.test.js       # 141
python tests/ui_test_leva7_1.py   # 12 (+ todas as anteriores)
```
Servidor `1.19.0` · app `API_MIN 1.19.0` · cache `mf-v35`.
