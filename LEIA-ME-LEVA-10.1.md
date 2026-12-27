# Leva 10.1 — Dividir em categorias com diferença automática, IR só da parte principal, editor mais claro, tarefa na fatura

## Dividir em categorias (importação e compra)
- A última categoria recebe a diferença sozinha: digitou 179,26 na primeira → a segunda vira 19,99.
  Com 3 categorias, a terceira fica com total − (1ª + 2ª). O campo automático fica tracejado.
- "+ Categoria" já entra com o que falta.

## Imposto de renda só da parte principal
- Linha dividida + "Vai para o IR" → aparece "Valor que vai para o IR": começa em **Só [primeira categoria]**
  (ex.: Só Saúde · 179,26). Dá para escolher outra parte ou "A linha toda".
- O relatório do IR soma só essa parte (nas parcelas também). Compras antigas continuam com a linha toda.

## Editor da linha importada
- Em blocos: Nome · Categoria (Uma | Dividir) · De quem é · Imposto de renda · Observação. Sem o "Mais opções".
- No computador, os blocos ficam em duas colunas. "Não importar esta linha" fica destacado no rodapé.

## Tarefa no Google
- Botão "Tarefa" também nas faturas de cartão (Dívidas › A pagar).
- Se o servidor publicado estiver sem a permissão (e-mail/Tarefas), o app diz exatamente o que fazer.

## Atualizar
1. Trocar Code.gs e Engine.gs (e o appsscript.json, se ainda não trocou).
2. Rodar `setup` (colunas novas: ir_cat em Compras, tarefa_id em Faturas).
3. Implantar › Gerenciar implantações › lápis › Nova versão.
4. GitHub (já enviado).
