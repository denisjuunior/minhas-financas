# Minhas Finanças — Leva 1 (Receitas)

## O que veio

| Tela | O que faz |
|---|---|
| **Mês** | Sobra de verdade = entra − comprometido. Navega mês a mês. Projeção de 12 meses que mostra quando cada dívida acaba |
| **Salário** | Holerite calculado: proventos (valor fixo ou % da base), RPPS/INSS e IRPF automáticos, outros descontos, consignados (parcela n/total), líquido e margem consignável |
| **Aumento %** | Você informa só a % e a data. O app recalcula bruto, descontos e líquido a partir daquele mês. Os aumentos se acumulam |
| **Dívidas** | Empréstimos (consignado, maquininha, pessoal…): saldo devedor, quitação e taxa (calculada sozinha se você não informar) |
| **Receita** | Honorários com a sua parte (%) e carnê-leão estimado |
| **Mais › Tabelas fiscais** | IRPF, redutor, RPPS e INSS com vigência. Quando a lei mudar, use **+ Nova vigência** |

Tabelas já cadastradas: IRPF mensal (Lei 15.191/2025), redutor até R$ 7.350 (Lei 15.270/2025) e INSS 2026 (Portaria MPS/MF 13/2026).

**Confira:** o RPPS veio como **14% sobre a base** e a margem consignável como **35%**. Não achei a lei da RioPretoPrev nem o decreto da margem. Compare com o seu holerite e ajuste em *Mais*.

## Ligar a nuvem (só na primeira vez)

1. `cd MinhasFinancas` · `clasp create --type standalone --title "Minhas Finanças API" --rootDir gas` · `clasp push` · `clasp open`
2. No editor, rode **setup**: ele cria a planilha *Minhas Finanças — Banco de dados* dentro da pasta pai do Drive (`1CTGcH6i…`). Toda subpasta futura também nasce lá dentro.
3. Google Cloud (pode ser o mesmo projeto do Milhas): *Credenciais › ID do cliente OAuth › Aplicativo da Web*. Em origens, adicione `https://denisjuunior.github.io` e `http://localhost:8000`.
4. *Propriedades do script*: `CLIENT_ID` (o ID acima) e `EMAILS_PERMITIDOS` (seu e-mail). Rode **diagnostico**.
5. *Implantar › Nova implantação › App da Web*, executar como **Eu**, acesso **Qualquer pessoa**. Copie a URL `/exec`.
6. Preencha `docs/config.js` (`API_URL` e `CLIENT_ID`).
7. Crie o repositório `minhas-financas` no GitHub. Em *Settings › Pages*, escolha **main** e **/docs**.

Para testar sem servidor: `python -m http.server 8000 -d docs` › **Experimentar só neste aparelho**.

## Testes

```
node --test tests/*.test.js        # 34 testes: motor (exemplos da Receita) e servidor
python tests/ui_test_leva1.py      # 37 verificações no navegador (Playwright)
```

## Versões

Servidor `VERSAO_API = 1.0.1` · app `API_MIN = 1.0.0` · cache `mf-v1`.
