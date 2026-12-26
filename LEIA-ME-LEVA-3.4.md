# Minhas Finanças — Leva 3.4 (Função do cartão)

## O que veio

| Onde | O que faz |
|---|---|
| **Cartão › editar** | **Função: Crédito / Débito / Múltiplo**. No débito somem o limite e os dias de fechamento e vencimento |
| **Bancos › cartões** | O cartão de débito aparece sem fatura nem limite ("sai direto da conta, sem fatura"); no múltiplo, a função aparece ao lado do banco |
| **Compra no cartão / empréstimo na fatura** | Só oferecem cartões de crédito e múltiplos |
| **Integração com o Milhas** | A função vai e volta junto com bloqueio e validade; vale a alteração mais recente |

## Para atualizar
1. Troque o **Code.gs**.
2. Rode o **setup** (coluna nova `funcao` na aba Cartoes).
3. Crie **Nova versão**.
4. O Minhas Milhas precisa estar na versão **1.24.0**.

## Testes
```
node --test tests/*.test.js       # 68
python tests/ui_test_leva3_3.py   # 16 (+ leva1, leva2, leva3, leva3_2)
```

## Versões
Servidor `1.6.0` · app `API_MIN 1.6.0` · cache `mf-v7`.
