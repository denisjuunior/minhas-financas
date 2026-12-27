# Minhas Finanças — Leva 8 (freio de gastos)

## O que veio

| Onde | O que faz |
|---|---|
| **Mês › Freio de gastos** | Cada categoria com teto: barra, % usado e quanto **resta** (ou quanto **passou**). Verde até 80%, amarelo de 80% a 100%, vermelho acima. Subcategorias somam na principal. O mês é o mesmo das faturas, como em "Para onde foi" |
| **Tetos** (botão no Mês e em Mais › Freio de gastos) | Um valor por mês para cada categoria principal, com a média dos últimos 3 meses e o gasto deste mês ao lado, para ajudar a escolher. Em branco = sem teto |
| **Compra no cartão** | Ao escolher a categoria e o valor, mostra na hora como fica o teto daquele mês **com esta compra**. Se for parcelada, avisa em que meses as parcelas estouram o teto |

Sem nenhum teto, o Mês mostra um convite para colocar.

## Para atualizar
1. Troque o **Code.gs** e o **Engine.gs**.
2. Rode o **setup** (coluna `teto` na aba Categorias).
3. Crie **Nova versão**.

## Testes
```
node --test tests/*.test.js     # 142
python tests/ui_test_leva8.py   # 8 (+ todas as anteriores)
```
Servidor `1.20.0` · app `API_MIN 1.20.0` · cache `mf-v36`.
