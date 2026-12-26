# Minhas Finanças — Leva 3.3 (Cartão bloqueado e validade, iguais no Minhas Milhas)

## O que veio

| Onde | O que faz |
|---|---|
| **Cartão › editar** | **Validade (MM/AA)**: a barra entra sozinha. A chave **Cartão bloqueado** serve para cartão novo aguardando desbloqueio; ao ligar, aparece **Recebido em** com a data de hoje |
| **Bancos › cartões** | Etiqueta **bloqueado**, "val. 08/31" e "aguardando desbloqueio desde …". Quando falta até 2 meses, ou se já venceu, aparece a etiqueta vermelha **vence**/**venceu** |
| **Tela do cartão** | As mesmas etiquetas ao lado do nome |
| **Integração com o Milhas** | Bloqueado, recebido em e validade vão e voltam entre os dois apps. Cada lado marca quando mudou (`status_em`) e vale o mais recente |

## Como a informação viaja
- **Daqui para o Milhas:** junto com o envio de sempre, quando um cartão muda aqui.
- **Do Milhas para cá:** quando o app abre (no máximo uma vez por hora) ou no botão **Trazer do Minhas Milhas**.

## Para atualizar
1. Troque o **Code.gs**.
2. Rode o **setup** (abre 4 colunas novas na aba Cartoes: `bloqueado`, `recebido_em`, `validade_mes`, `status_em`).
3. Implantar → Gerenciar implantações → lápis → **Nova versão**.
4. O Minhas Milhas precisa estar na versão **1.23.0** (leva 11.6), com setup rodado.

## Testes
```
node --test tests/*.test.js       # 67
python tests/ui_test_leva3_3.py   # 10 (+ leva1, leva2, leva3, leva3_2)
```

## Versões
Servidor `1.5.0` · app `API_MIN 1.5.0` · cache `mf-v6`.
