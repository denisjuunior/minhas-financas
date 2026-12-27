# Leva 6.1 — Contas a pagar, lembrete por e-mail e tarefa no Google

## Dívidas › A pagar
- Tudo o que vence, organizado por data: **Vencidas**, **Hoje**, **Próximos 7 dias** e **Depois**.
  - **Boleto recorrente:** em Recorrentes, escolha "Boleto (vai para Contas a pagar)" (ex.: Claro, convênio). Cada mês vira uma conta a pagar no dia do vencimento. Ela fica prevista no Mês até você quitar e não duplica.
  - **Dívida com amigo ou conta avulsa:** "+ Conta a pagar" (ex.: devolver ao João, IPVA). Se for para uma pessoa, quitar não vira gasto novo.
  - **Faturas de cartão em aberto:** aparecem na lista; "Pagar" abre o cartão.
- **Quitar:** você escolhe como pagou:
  - **pela conta (PIX/débito/boleto):** vira despesa naquela conta;
  - **no cartão de crédito:** você informa o total cobrado e em quantas vezes. A conta vai para a fatura e **os juros/taxa ficam lançados à parte**, em Tarifas e juros. O resumo mostra quanto de juros você pagou no ano por quitar contas no cartão;
  - **em dinheiro.**
- **Importação:** ao importar a fatura, a compra que você já lançou à mão (conta paga no cartão, recorrente…) vem marcada para não duplicar.
- **Mês:** as contas a pagar não quitadas entram no Comprometido ("Contas a pagar").

## Lembrete por e-mail
- Todo dia às 7h, se houver conta vencida, vencendo hoje ou nos próximos dias (padrão: 3), o servidor manda um e-mail para o seu endereço em EMAILS_PERMITIDOS.
- Liga/desliga e "dias antes" ficam na tela A pagar. "Testar e-mail" manda na hora.

## Tarefa no Google
- Em cada conta, o botão "Tarefa" (ou "Criar tarefa no Google", ao cadastrar) cria uma tarefa com o valor e o vencimento na sua lista padrão do Google Tarefas. Ela aparece no app Tarefas, no Gmail e na Agenda.

## Atualizar
1. `clasp push --force`, para enviar também o **appsscript.json** (permissões novas: enviar e-mail e Google Tarefas).
2. Rodar o **setup** e **autorizar** quando o Google pedir. O setup cria a aba Contas_a_Pagar e o gatilho diário das 7h.
3. Nova versão da implantação.

Servidor 1.17.0:
- aba **Contas_a_Pagar**;
- colunas novas: `recorrentes.cobranca`, `compras.conta_pagar_id` e `despesas.conta_pagar_id`;
- ações novas: `tarefa_google` e `lembrete_agora`.
