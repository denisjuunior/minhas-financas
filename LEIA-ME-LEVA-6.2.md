# Minhas Finanças — Leva 6.2 (compra mais leve, importar num lugar só, cores dos bancos)

## O que veio

| Onde | O que faz |
|---|---|
| **Compra no cartão** | Ao escolher o cartão, os outros recolhem: fica só ele, com **Trocar cartão (N)**. Cada cartão aparece com a cor dele |
| **Importar extrato ou fatura** | Um lugar só, em **Lançar (+)** e em **Mais**. A **fatura do cartão** acha o cartão pelo final (se não achar, você escolhe); o **extrato da conta** lê Santander, Bradesco, BB, Caixa, Mercado Pago, Wise (outros pela IA). Também em **Bancos › Cartões › Importar fatura** |
| **Repaginar cores** | Em **Mais** e em **Bancos › Cartões**. Sugere a cor do banco ou da bandeira para cartões e contas, mostrando a cor de agora → a nova. Toque para deixar algum de fora e **Aplicar**. As cores dos cartões vão também para o Minhas Milhas |

## Cores sugeridas (exemplos)
Platinum Amex prata · Horizon azul-marinho · AAdvantage azul · Latam índigo · Azul azul · Ourocard Visa Infinite azul BB · Ourocard/BB amarelo · Santander/Unique vermelho · Caixa azul · Mercado Pago azul-claro · Bradesco vermelho · Itaú laranja · Wise verde · Black preto.

## Para atualizar
Só o app mudou: suba `docs/` (feito pelo GitHub). Não precisa trocar o servidor.

## Testes
```
node --test tests/*.test.js        # 138
python tests/ui_test_leva6_2.py    # 8 (+ todas as anteriores)
```
Cache `mf-v33`.
