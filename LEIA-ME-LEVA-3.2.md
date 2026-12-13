# Minhas Finanças — Leva 3.2 (Contas bancárias e simulador de férias)

## O que veio

| Onde | O que faz |
|---|---|
| **Bancos** (antigo "Cartões") | **Contas correntes** em cima e cartões embaixo. Cada conta tem saldo, limite especial, juros % a.m., dia da cobrança, dias sem juros e IOF |
| **Conta › simular** | "Usar R$ X por N dias": juros só depois dos dias sem juros, mais IOF de 0,0082% ao dia (até 365 dias) e 0,38% fixo |
| **Conta no vermelho** | Mostra quanto vai custar (juros + IOF) até a próxima data de cobrança |
| **Empréstimo** | Escolha a conta: o credor vem do banco. Dívidas e a conta mostram a ligação |
| **Lançar** | Saiu o reajuste (fica só na Vida profissional) e entrou **Conta bancária** |
| **Vida profissional › Férias** | Dias gozados (30/20/15/10), dias vendidos (0/10), 1/3 sobre 30 dias e abono com 1/3. Calcula como a folha da Prefeitura: dias trabalhados proporcionais, RPP e IR das férias separados, abono isento |
| **Conferência** | Digite o líquido do recibo de férias: aparece **Confere ✓** ou a diferença |

O holerite de **fev/2026** (20 dias de férias + 10 vendidos) confere: férias 5.518,30, 1/3 2.759,15, abono 3.678,87, RPP 182,88 + 365,76, IR das férias 1.200,59 e adiantado 11.842,90. A diferença é de no máximo 2 centavos, por arredondamento.

## Testes
```
node --test tests/*.test.js       # 66
python tests/ui_test_leva3_2.py   # 15 (+ leva1 37, leva2 26, leva3 30)
```

## Versões
Servidor `1.4.0` (aba nova **Contas** e coluna `conta_id` em Empréstimos) · app `API_MIN 1.4.0` · cache `mf-v5`.
