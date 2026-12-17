# Horário na compra e confirmação pela Tarotify

## Uso
1. No formulário de compra, abra **Ver horários disponíveis** em cada leitura, selecione dia e horário em Brasília e crie o pedido. A solicitação não bloqueia o horário. Duas pessoas podem solicitar a mesma vaga. Um carrinho exige horários distintos que respeitem duração e intervalo.
2. O pagamento continua sendo verificado pelo Mercado Pago. Na conta, o cliente pode abrir o pedido e solicitar outro horário enquanto o pedido estiver pendente ou pago, antes da confirmação. Isso não gera nova cobrança.
3. Em **Administração → Agenda → Solicitações pagas**, confira o pedido e use **Confirmar horário**. A confirmação revalida a disponibilidade, o pagamento e a escolha original sob bloqueio transacional. A antecedência é exigida ao solicitar. Uma solicitação já feita pode ser aprovada até antes do início. Se o horário já passou ou está ocupado, combine outra opção pelo contato do pedido e peça ao cliente que altere a solicitação. A área de pedidos permite agendamento administrativo em outro horário combinado.
4. O pedido passa a **Consulta agendada**. O cliente vê o compromisso na conta. O painel exibe o comprovante no período escolhido. Ao usar o aplicativo, clique em **Abrir comprovante no WhatsApp** e depois em **Enviar**. O botão abre a conversa do destino configurado, inclusive a conversa consigo mesmo. O texto contém apenas número de pedido, data, horário de Brasília e formato da entrega.
5. Pedidos anteriores sem solicitação mantêm o fluxo de agendamento antigo. A remarcação de uma reserva confirmada continua sujeita às regras vigentes. O recibo é gerado nas confirmações e remarcações administrativas.

## Implantação
A migration 011 depende de 010. Para atualizar sem interromper a loja, execute no SQL Editor apenas a primeira transação de 011, até o primeiro COMMIT. Configure o destino em sessão administrativa com a instrução abaixo substituindo o marcador por dígitos com DDI e DDD. Não grave o número em repositório, variáveis públicas ou dados de contato público.

~~~sql
insert into public.agenda_destination(phone) values ('<destino>')
on conflict(singleton) do update set phone=excluded.phone;
~~~

Publique a aplicação e confira a compra. Execute então a segunda transação da migration para revogar a criação de novos pedidos pelas funções antigas. Não reaplique a primeira parte. Se for necessário voltar ao código anterior, restaure os privilégios de execução de place_order_checkout e place_cart_checkout para authenticated em conjunto com a versão anterior, sem remover colunas nem apagar registros.

## Automação opcional
O aplicativo por si só usa envio manual. Para enviar sem intervenção é necessário configurar um remetente da WhatsApp Business Platform distinto do destino, obter permissão whatsapp_business_messaging e ter um modelo aprovado em pt_BR com duas variáveis posicionais no corpo. Exemplo de texto para submissão ao provedor

> Tarotify · Agendamento confirmado. Pedido #{{1}} para {{2}} (Brasília). Entrega por foto e áudio.

Confira os [preços da Meta](https://business.whatsapp.com/products/platform-pricing) e as [regras de modelos](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/) antes de ativar. A classificação e aprovação ficam a cargo da Meta. Na Cloudflare configure AGENDA_WHATSAPP_PHONE_ID com o ID do remetente, AGENDA_WHATSAPP_TEMPLATE com o nome aprovado e AGENDA_WHATSAPP_TOKEN como segredo de execução. Somente depois de validar com destinatário de teste e autorizar custos, ajuste AGENDA_WHATSAPP_ENABLED para true. Mantenha false para desativar.

A aplicação solicita envio após a transação de confirmação administrativa. O banco impede disparo duplicado. O estado accepted significa que a API aceitou a solicitação. A entrega final não é monitorada. Falhas de conexão ou resposta ambígua não disparam novas tentativas nem desfazem a reserva. Confira no WhatsApp antes de usar o botão manual. Não são transmitidos nome, contato, perguntas ou dados de pagamento.
