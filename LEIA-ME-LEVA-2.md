# Minhas Finanças — Leva 2 (Cartões + visual novo)

## O que veio

| Onde | O que faz |
|---|---|
| **Visual** | Minimalista: branco, tinta quase preta, números grandes sem caixa colorida, fonte Inter, ícone novo |
| **Cartões** (barra de baixo) | Fatura aberta de cada cartão, limite usado e disponível, e quanto as parcelas futuras ainda prendem |
| **Cartão › fatura** | Navega fatura a fatura: itens em ordem de data, parcela n/total, fechamento, vencimento e situação. **Marcar como paga** libera o limite |
| **+ › Compra no cartão** | Valor, descrição, cartão e parcelas. Mostra em que fatura cai e o disponível depois. Lembra o último cartão usado |
| **Empréstimo da maquininha** | Escolha o cartão: as parcelas entram na fatura dele, sem contar duas vezes no mês |
| **Mês** | O comprometido agora soma as faturas que vencem no mês. A projeção de 12 meses inclui as parcelas |
| **Salário** | No celular saiu da barra (fica em *Mais* e no Mês). No computador continua no menu |

Regra da fatura: compra **no dia do fechamento ou depois** vai para a fatura seguinte. A fatura é identificada pelo mês do vencimento.

## Integração com o Minhas Milhas

O servidor do Finanças conversa com o servidor do Milhas, com uma senha só dessa integração. O celular não participa.
- **Vai para o Milhas:** nome, banco, final, cor, data de cancelamento e o gasto em compras por mês de fatura, que preenche o campo `gastos` usado pela anuidade com meta.
- **Fica no Milhas:** programa, pontos por dólar, anuidade e sala VIP. A integração não mexe nesses campos.
- **Quando:** a cada alteração em cartão ou compra, depois que a sincronização termina. Se falhar, o motivo aparece em *Cartões*.
- **Trazer do Minhas Milhas:** importa os cartões que você já tem lá, com o mesmo id e sem duplicar.

### Ligar (uma vez)
1. No Apps Script do **Finanças**, rode **gerarTokenMilhas** e copie o valor que aparece no log.
2. No Apps Script do **Milhas**, crie a propriedade `FIN_TOKEN` com esse valor.
3. No **Finanças**, crie a propriedade `MILHAS_URL` com a URL `/exec` do Milhas.
4. Rode **diagnostico** no Finanças. Deve aparecer "Integração Milhas: configurada".

## Testes
```
node --test tests/*.test.js     # 49 testes (motor + servidor + integração)
python tests/ui_test_leva1.py   # 36 verificações
python tests/ui_test_leva2.py   # 26 verificações
```
No Milhas: `node --test tests/gas.test.js` (56 testes, 3 novos da integração).

## Versões
Finanças: servidor `1.1.0` · app `API_MIN 1.1.0` · cache `mf-v2`. Milhas: servidor `1.20.0`.
