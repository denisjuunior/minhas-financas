# Leva 10 — Informe do imposto de renda, tabela do IRPF sempre em dia, Selic e moedas automáticas

## Relatório do IR (Mais › Imposto de renda)
- Estimativa do ajuste da declaração: **pagar** ou **restituir**, comparando a declaração completa com a
  simplificada e mostrando a melhor.
- Rendimentos tributáveis do salário (pelo holerite) e recebidos de pessoa física (receitas com carnê-leão),
  previdência oficial, **imposto retido na fonte**, carnê-leão do ano e dependentes.
- Deduções da completa: previdência oficial, dependentes, saúde, educação (com o limite por pessoa),
  PGBL (até 12%), pensão e livro-caixa. Tabela mês a mês.
- Avisa as receitas sem carnê-leão (confira se são tributáveis).
- As despesas dedutíveis continuam embaixo. O **PDF do ano** agora traz também os rendimentos, o imposto retido e a estimativa.
- Fora da conta: 13º e aplicações (tributação exclusiva). Quem confirma é você ou o contador.

## Tabela do IRPF
- Botão **"Verificar tabela do IRPF"** (no IR e em Tabelas fiscais): o servidor lê a página oficial da Receita
  Federal (Tributação de AAAA), compara com o app e mostra o que mudou. **"Atualizar a tabela no app"** grava.
- Se a página não puder ser lida, há a opção "Pesquisar com a IA" (com busca do Google). Você confere antes de aplicar.
- Toda semana o servidor confere sozinho. Se a página oficial mudou, ele atualiza e manda um e-mail
  (só aplica sozinho o que leu da página da Receita, nunca o que veio da IA).
- Nova tabela anual (declaração 2027 / ano-calendário 2026): faixas, dependente R$ 2.275,08, instrução
  R$ 3.561,50, simplificado R$ 17.640,00 e a redução anual (Lei 15.270/2025).

## Selic e moedas
- Selic meta do Banco Central (SGS 432) todo dia. A "taxa de referência" do plano de investimento segue a
  Selic sozinha (no plano dá para desligar e fixar uma taxa).
- Moedas: já atualizavam a cada 6 horas e continuam assim. Tabelas fiscais mostra Selic e moedas.

## Atualizar
1. Trocar Code.gs e Engine.gs.
2. Rodar `setup` uma vez (grava a tabela anual).
3. Implantar › Gerenciar implantações › lápis › Nova versão.
4. GitHub (já enviado).
