# Leva 4 — Importar faturas, categorias e "O que me devem"

**Importar fatura (PDF):** Bancos › Cartões › cartão › *Importar fatura (PDF)*. O PDF é lido no próprio celular (nada vai para fora).
- Leitores: Bradesco, Caixa, Santander, Banco do Brasil, Itaú e Mercado Pago. As 8 faturas de dezembro conferem centavo a centavo com o total.
- O app confere a soma das linhas com o total da fatura e avisa a diferença.
- Parcela 7/10 vira as parcelas 7 a 10 (as próximas já aparecem nas faturas seguintes). Importar de novo, ou importar a fatura do mês seguinte, não duplica.
- Ficam de fora: pagamento da fatura anterior. Entram: estornos e créditos (negativos), encargos e IOF do parcelado, anuidade, saldo não pago da fatura anterior e juros do rotativo.
- Compra no exterior guarda a moeda e o valor original.
- Em cada linha: categoria, de quem é (você ou outra pessoa, com %), ou "não importar". "Fazer igual nas outras" aplica à mesma loja; "Tudo deste cartão é de…" marca um cartão inteiro (ex.: o titular da sua mãe).

**Categorias:** Mais › Categorias de despesa (21 padrão, editáveis). O app aprende: quando você corrige a categoria de uma loja, a próxima vem certa.

**O que me devem:** Dívidas › *Me devem*. A parte de cada pessoa vence junto com a fatura; *Recebi* e *Emprestei* ajustam o saldo; *Copiar resumo* gera o texto para o WhatsApp.

**Também nesta leva:** limite único do Banco do Brasil (todos os cartões do BB dividem o limite); cartão cancelado com parcela a vencer continua aparecendo; total das contas separado por moeda; o setup pede a permissão de gatilhos (appsscript.json com as permissões).

Servidor 1.8.0 — abas novas: Categorias, Regras_Categoria, Pessoas, Pessoas_Lancamentos, Importacoes; colunas novas no fim de Compras e Cartoes. **Rodar o setup.** App ?v=11.
Conferir as faturas reais no computador: `npm i pdfjs-dist@3.11.174` e `node tests/conferir_faturas.js faturas/*.pdf`.
