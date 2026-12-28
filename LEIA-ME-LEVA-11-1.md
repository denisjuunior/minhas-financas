# Leva 11.1 — SMS do Bradesco, Pix repetido, login e notícias

- **Login:** depois de entrar uma vez, o app usa uma sessão do próprio servidor (90 dias, renova a cada uso). Para derrubar todos os aparelhos (ex.: celular perdido), apague a propriedade SESSAO_SEGREDO no Apps Script.
- **Caixa:** a mesma notificação repetida em até 10 min aparece uma vez só; cópia de uma já tratada não volta. O servidor usa trava para não gravar duas ao mesmo tempo.
- **SMS do Bradesco:** a descrição passa a ser o nome da loja.
- **Notícias:** só promoção/oportunidade de banco, cartão, pontos ou investimento. Fora futebol, IPTU, loteria, "Porto Alegre" etc.
- **MacroDroid (RCS):** avisos que chegam pelo app Mensagens não disparam o gatilho de SMS. Crie uma macro "Notificação recebida" do app Mensagens, só com texto contendo R$.

Atualizar: clasp push --force → setup → Implantar › Gerenciar implantações › lápis › Nova versão.
