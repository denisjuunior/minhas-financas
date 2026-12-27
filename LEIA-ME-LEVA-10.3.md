# Leva 10.3 — Previdência privada (PGBL e VGBL) nos investimentos, já organizada para o IR

- Bancos › Investimentos › + Aplicação › tipos novos **Previdência PGBL** e **Previdência VGBL**.
  Campos próprios: seguradora/fundo, **CNPJ** (vai no IR) e tabela de imposto no resgate
  (regressiva ou progressiva). Aplicar, resgatar e atualizar saldo funcionam como nas outras aplicações.
- Mais › Imposto de renda › bloco **Previdência privada**:
  - PGBL: soma o que **você** aplicou no ano (dinheiro de outra pessoa fica de fora) e entra nas deduções
    da declaração completa com o limite de 12% da renda tributável. Lembra que vai em Pagamentos
    efetuados (código 36) e que só deduz quem contribui para o INSS ou regime próprio.
  - VGBL: não deduz. Mostra o saldo de 31/12 (e o do ano anterior) para Bens e Direitos.
- O PDF do ano traz a previdência também.

## Atualizar
1. Trocar Code.gs e Engine.gs.
2. Rodar `setup` (colunas novas em Investimentos: cnpj, regime_ir).
3. Implantar › Gerenciar implantações › lápis › Nova versão.
4. GitHub (já enviado).
