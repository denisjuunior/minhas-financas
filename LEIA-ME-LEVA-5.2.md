# Leva 5.2 — Bolão, rodízio, empréstimo parcelado, IA e telas no computador

## Bolão / vaquinha
- No extrato, o tipo **"Bolão / vaquinha"** junta o dinheiro da galera e o pagamento do jogo. Só a sua cota conta como gasto (no Comprometido e em Apostas).
- **"+ Novo bolão"** direto na linha do extrato. O botão **"Pôr no bolão as outras entradas de R$ X destes dias"** marca de uma vez os PIX iguais.
- **Dívidas › Me devem › Bolões e vaquinhas**: mostra quanto foi arrecadado, quanto você pagou e a sua cota. Lá você monta a lista de quem participa, com a cota de cada um; quem não pagou aparece em Me devem e na cobrança.
- **Reembolso com categoria** agora abate também do Comprometido.

## Rodízio (ex.: Spotify Família)
- **Dívidas › Me devem › Rodízios**: informe nome, valor, dia, cartão, nome na fatura (ex.: SPOTIFY), mês de início e a ordem de quem paga (você e as pessoas).
- Cada mês o app sabe de quem é a vez. O botão **"Lançar"** cria a compra no cartão com um toque. Se não for a sua vez, o valor fica em Me devem da pessoa.
- Ao importar a fatura, a linha do Spotify já vem na conta de quem é a vez. Se você já tinha lançado à mão, ela vem marcada para não duplicar.

## Empréstimo para pagar em parcelas
- Em **Emprestei**, escolha **"Ela te paga em" 5x** e a data da 1ª parcela. Cada parcela entra na cobrança do seu mês ("Parcela 1/5 do empréstimo de 250,00").

## Leitura pela IA (qualquer outro arquivo)
- Banco sem leitor próprio, PDF só com imagem (como o da Caixa), foto, CSV, OFX ou TXT: o servidor manda o arquivo para o **Gemini**, e o app abre a mesma tela de conferência com o aviso **"Lido pela IA"**.
- Funciona em Importar extrato, Importar fatura e no Compartilhar do celular, que agora aceita foto, CSV e OFX além de PDF.
- **Você precisa colocar a chave:** Apps Script › Configurações do projeto › Propriedades do script › `GEMINI_KEY`. A chave nunca vai para o app nem para o GitHub.
- Opcional: `GEMINI_MODEL`, para usar outro modelo. O padrão é `gemini-flash-latest`.
- O conteúdo do arquivo vai para o Google (Gemini) para ser lido.

## Telas
- **Mês**: os "Próximos 12 meses" viraram um gráfico de colunas, com sobra acima e falta abaixo do zero. Mostra quando você volta ao azul, o pior e o melhor mês, a soma dos 12 meses e quando cada empréstimo termina. Tocar num mês abre esse mês.
- **Bancos › Contas**: cartões novos com a sigla do banco, o saldo em destaque, o limite em barra, as moedas em blocos e os cartões ligados em chips. No computador, ficam em duas colunas.
- **PDF de cobrança**: a sua descrição (observação ou nome fantasia) fica em cima e o nome do lançamento na fatura embaixo. A descrição longa quebra de linha em vez de invadir a coluna Parcela. O texto do WhatsApp segue o mesmo padrão.
- **Computador**: as telas ficaram mais largas. As janelas com muito conteúdo (pessoa, bolão, rodízio, conta…) abrem largas, em duas colunas. No celular, tudo continua em uma coluna.

Servidor 1.14.0:
- abas novas **Boloes** e **Rodizios**;
- colunas novas: `movimentos.bolao_id`, `compras.rodizio_id`, `pessoa_lanc.parcelas` e `pessoa_lanc.primeira`;
- ação `ia_ler`.

Testes:
- `node --test tests/*.test.js`
- `python3 tests/ui_test_leva5_2.py`

Os dados dos testes são fictícios.
