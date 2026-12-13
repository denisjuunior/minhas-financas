# Minhas Finanças — Leva 3 (Cadastro funcional e holerite completo)

## O que veio

| Onde | O que faz |
|---|---|
| **Visual** | Verde-musgo como cor do app, blocos em cartões brancos e uma cor discreta por assunto. O ícone da aba (favicon) ficou com os cantos transparentes |
| **Salário › ficha** | Matrícula, cargo, vínculo, admissão, tabela e referência, regra de quinquênio e de referência, carga horária, divisor da hora, auxílio-alimentação e auxílio-saúde |
| **Vencimento pela tabela** | Rubrica "Tabela": o valor sai da tabela salarial pela sua referência no mês. A referência sobe sozinha a cada 2 anos a partir de 15/07/2028 |
| **Quinquênio automático** | Conta os quinquênios desde a admissão (5% cada) sobre a base "Adicionais" |
| **Bases de cálculo** | Cada rubrica escolhe em que entra: Previdência, IR, Adicionais, Hora extra e Margem |
| **Hora extra** | Horas × (base "Hora extra" ÷ divisor) × (1 + adicional). Lance com início e fim no mês |
| **Função gratificada** | Valor fixo com **Encerrar neste mês**. Portarias anexadas vão para *Drive › Minhas Finanças › Portarias* |
| **Próximas mudanças** | Datas de referência e quinquênio, com o novo bruto e quanto o líquido muda |
| **Tabelas fiscais** | Nova "Tabela salarial", com vigência (Nível Médio, LC 815/2026). A previdência pode cortar os centavos, como no holerite |
| **Mais › Backup** | Baixar backup (JSON) e importar arquivo |

O holerite de **nov/2026** confere ao centavo: bruto 9.886,69, RioPretoPrev 661,90, IRRF 1.472,73 e líquido 6.664,30.

## Seu cadastro inicial
O arquivo **`cadastro-inicial.json`**, na pasta MinhasFinancas, traz o que estava no holerite de nov/2026: a ficha, as 4 rubricas, os 6 consignados e o RPPS cortando os centavos. Ele **não vai para o GitHub**.

Para usar, abra no app **Mais › Backup › Importar arquivo** e escolha esse arquivo.

Confira depois:
- a data de início da FG, que ficou 01/01/2026, e anexe a portaria;
- as bases da FG (marquei IR e Margem);
- o % da margem consignável;
- se apagou rubricas e empréstimos de teste criados antes.

## Testes
```
node --test tests/*.test.js     # 59 testes (o holerite real é reproduzido ao centavo)
python tests/ui_test_leva1.py   # 36
python tests/ui_test_leva2.py   # 26
python tests/ui_test_leva3.py   # 23 (usa um cadastro de exemplo que fica só no seu computador)
```

## Versões
Servidor `1.2.0` · app `API_MIN 1.2.0` · cache `mf-v3`.
