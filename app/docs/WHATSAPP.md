# Vendas pelo WhatsApp

## Experiência do cliente

O cliente entra na conta, escolhe os serviços e preenche o pedido. O botão **Combinar pagamento pelo WhatsApp** abre uma conversa com a Tarotify. A mensagem inclui os números dos pedidos, o nome comercial das leituras e os valores. O cliente decide se quer enviá-la. Nenhuma mensagem é disparada automaticamente. Perguntas, contexto, dados cadastrais e credenciais ficam fora do link.

## Conferência e entrega

1. Abra **Pedidos** e filtre por **Aguardando confirmação do pagamento**. Compare o número e o total do pedido no painel com o valor recebido no banco. O texto da mensagem pode ser alterado pelo cliente.
2. Só aprove após confirmar o crédito no extrato. Informe o identificador real da transação. Ao recusar, registre o motivo. A decisão afeta todas as leituras daquele carrinho em conjunto. A mesma referência não pode ser usada para pagar outra compra.
3. Abra cada leitura aprovada, anexe a foto e o áudio e clique em **Concluir e liberar entrega**. O prazo de 48 horas corridas começa com a confirmação. A entrega fica disponível na conta do cliente.
4. Se necessário, efetue a devolução no banco antes de registrar o estorno da leitura no painel.

## Configuração

- Aplique a migration 014 após a 013. Publique o código correspondente na mesma atualização. O WhatsApp cadastrado em **Catálogo e redes sociais** deve incluir DDI e DDD, somente dígitos. O site bloqueia novas compras se o número estiver vazio.
- **Vendas e WhatsApp** permite pausar e reabrir as contratações. A migration preserva esse controle. Os pacotes de duas e três perguntas ficam inativos e podem ser reativados em **Serviços** após revisar os preços.
- A rota de criação de checkout anterior responde com HTTP 410. Novas preferências são bloqueadas também no banco. O histórico e o processamento de notificações sobre cobranças antigas continuam disponíveis. Os pedidos antigos preservam o preço contratado. Confira eventuais créditos anteriores antes de orientar o cliente a criar um novo pedido.
- Não é necessário cadastrar credenciais bancárias ou contratar a API de mensagens. O WhatsApp abre uma conversa e a Tarotify orienta o pagamento diretamente.
