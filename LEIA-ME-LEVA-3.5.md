# Minhas Finanças — Leva 3.5 (Várias moedas)

## O que veio

| Onde | O que faz |
|---|---|
| **Conta › Tipo** | **Conta corrente** ou **Digital / multimoeda** (Wise, Nomad…). A digital tem moeda principal e **saldos em outras moedas** (+ Moeda) e não mostra cheque especial |
| **Bancos** | Cada conta mostra os saldos por moeda com o valor aproximado em reais. Em cima aparece o **total nas contas** em reais |
| **Cartão › Conta ligada** | Liga o cartão à conta (ex.: cartão Wise → conta Wise). A conta mostra o cartão ligado |
| **Compra no cartão** | Escolha a moeda (R$, as que você usa ou "Outra…"). Você digita o valor na moeda, a cotação e o IOF (3,5%) vêm preenchidos, e na fatura entra o valor em reais. A fatura mostra também o valor original |
| **Mais › Cotações** | Reais por moeda, editáveis à mão, ou **Atualizar pela internet** (o servidor busca na AwesomeAPI). Ao abrir Bancos, atualiza sozinho a cada 6 h |
| **Saldo da conta** | Saiu a frase de ajuda do sinal de menos |

## Testes
```
node --test tests/*.test.js       # 74
python tests/ui_test_leva3_5.py   # 15 (+ leva1, 2, 3, 3_2, 3_3)
```

## Versões
Servidor `1.7.0` (colunas novas: Contas `tipo`, `moeda`, `saldos_moedas` · Cartoes `conta_id` · Compras `moeda`, `valor_moeda`, `cotacao`, `iof_pct`) · app `API_MIN 1.7.0` · cache `mf-v9`.
