# Leva 3.6 — Cotações automáticas, Bancos em abas, cartão sem limite

- **Cotações sozinhas:** o servidor atualiza USD, EUR, GBP (e qualquer moeda em uso) a cada 6 horas, mesmo com o app fechado. O app também atualiza ao abrir. Se a AwesomeAPI falhar, usa o Frankfurter (Banco Central Europeu) e depois o ExchangeRate-API. Em Mais › Cotações aparece a fonte ou o motivo do erro.
- **Bancos:** duas abas, **Contas** e **Cartões**, cada uma com o seu resumo no topo. Contas separadas em correntes e digitais/multimoeda; cartões em crédito e débito.
- **Cartão sem limite pré-definido** (ex.: Amex Platinum): opção no cadastro do cartão. Não entra na soma de limite usado/disponível.

Servidor: VERSAO_API 1.7.1 (nova coluna `sem_limite` no fim da aba Cartoes). **Rodar o setup** cria o gatilho de 6 em 6 horas (o Google pede autorização nova na primeira vez).
App: ?v=10.
