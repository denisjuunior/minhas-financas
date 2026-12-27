# Minhas Finanças — Leva 8.1 (plano para sair das dívidas)

## O que veio

**Dívidas › Eu devo › Plano para quitar** (no mês atual, depois da lista):

- **Dívidas consideradas:** empréstimos (consignado, pessoal…), maquininhas que vieram na fatura e **cheque especial** (conta no vermelho, com os juros que você cadastrou na conta).
- **Dá para adiantar por mês:** com o valor que sobra por mês, o app simula mês a mês. O extra vai todo para a dívida-alvo; quando ela acaba, a parcela dela passa a ajudar a próxima (bola de neve).
- **Ordem:** **Juros maior** primeiro (o que mais economiza) ou **Menor saldo** primeiro (o que acaba dívidas mais rápido).
- **Resultado:**
  - mês em que você fica **livre de tudo**, comparado com hoje;
  - juros até o fim e **quanto economiza**;
  - para cada dívida, a posição na fila e o mês em que acaba (e quando acabaria hoje).
- **Fora do plano:** toque numa dívida para deixá-la de fora (ex.: consignado em folha que você não quer adiantar).
- O valor e as escolhas ficam guardados neste aparelho.

Sem nenhum extra, mostra a situação de hoje. Cheque especial sem pagamento aparece como "não acaba".
Maquininha sem taxa informada vai para o fim da fila.

## Para atualizar
Só o app e o motor: troque o **Engine.gs** (o Code.gs não mudou nesta leva) e crie **Nova versão**. Não precisa rodar o setup.

## Testes
```
node --test tests/*.test.js       # 143
python tests/ui_test_leva8_1.py   # 7 (+ todas as anteriores)
```
Cache `mf-v37`.
