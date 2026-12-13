# Minhas Finanças — Leva 3.1 (Vida profissional separada do Mês)

## O que mudou

| Onde | O que faz |
|---|---|
| **Vida profissional** (Mais e menu do computador) | Tudo do salário num lugar só, em abas: **Cadastro · Rubricas · Reajustes · Holerite · Carreira** |
| **Cadastro** | Ficha, admissão, referência, quinquênio, jornada, **previdência (RioPretoPrev — padrão)**, dependentes, margem e benefícios |
| **Rubricas** | Lista fixa de proventos e descontos (não depende do mês). As encerradas ficam guardadas à parte |
| **Reajustes** | % + data + **onde se aplica**: tabela salarial inteira, todas as reajustáveis, uma rubrica (ex.: a gratificação) ou o auxílio-alimentação. Também abre as tabelas salariais |
| **Holerite** | O cálculo mês a mês (proventos, RioPretoPrev, IR, consignados, margem) |
| **Carreira** | Próximas referências e quinquênios, com o novo bruto e o novo líquido |
| **Mês** | Só o **crédito do líquido**. Consignados e benefícios não aparecem mais aqui |
| **Datas** | O aviso não redesenha mais a tela: digitar o ano não pula de campo |

Previdência: o regime agora fica no cadastro e vem como **RioPretoPrev (RPPS), 14%**. A escolha antiga de "INSS" na tela Mais foi desconsiderada.

## Testes
```
node --test tests/*.test.js     # 61
python tests/ui_test_leva1.py   # 37
python tests/ui_test_leva2.py   # 26
python tests/ui_test_leva3.py   # 30
```

## Versões
Servidor `1.3.0` (coluna nova `alvo` em Aumentos) · app `API_MIN 1.3.0` · cache `mf-v4`.
