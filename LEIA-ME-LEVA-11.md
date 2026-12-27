# Leva 11 — Promoções dos seus bancos + caixa de entrada

## O que mudou
- **Barra de promoções** no topo do Mês (igual à do Milhas e do jurídico): notícias de promoções, cashback, pontos, cartões e investimentos dos bancos e cartões cadastrados no app. Os seus bancos aparecem primeiro. Toque num item para ver a prévia e depois "Abrir no site".
- **Mais › 🏷️ Promoções dos seus bancos**: lista completa, com filtro por tipo e por banco e o botão "Atualizar".
- A busca é feita no servidor (Google Notícias), sem IA e sem chave. Fica 1h em cache e é atualizada sozinha a cada 3h quando o app abre.
- **Caixa de entrada**: quando o leitor não acha o nome da loja, mostra o texto da notificação em vez de "(sem descrição)".
- **Transferência entre suas contas**: um Pix que saiu de um banco e um Pix do mesmo valor que entrou em outro, em até 15 min, aparecem juntos. Use "É transferência" (não vira gasto nem entrada) ou "Não, são separados".

## Arquivos
- gas/Code.gs, gas/Engine.gs (VERSAO_API 1.29.0)
- docs/app.js, docs/app.css, docs/engine.js, docs/store.js (API_MIN 1.29.0), docs/sw.js, docs/index.html
- tests/engine9.test.js, tests/gas.test.js, tests/ui_test_leva11.py

## Atualizar
clasp push --force → setup → Implantar › Gerenciar implantações › lápis › Nova versão → GitHub (já enviado).
