# Tarotify — ativação do Checkout Pro

Atualização de 14/12/2026. O Checkout Pro substitui o Pix direto nos novos pedidos. A aplicação e os segredos já foram configurados. Verifique o estado das vendas em **Administração → Mercado Pago → Aceitar novos pedidos**. As instruções de criação são para instalações novas.

## Carrinho e agenda

Após a migration 008, aplique uma única vez a migration [009](../supabase/migrations/202612140009_cart.sql). Ela mantém os pedidos anteriores e não ativa vendas. O Wrangler da Tarotify usa o modo de produção com a integração habilitada. Os segredos ficam no Worker. Use um banco e credenciais de teste separados para homologação.

Na página de contratação, use os botões de quantidade ou adicione outra leitura. O limite é de oito leituras por compra e por minuto por conta. Uma emergência exige autorização individual e compra separada. A seleção e as perguntas ficam na página até criar o pedido. Após a criação, confira o total em **Minhas consultas** antes de pagar. Cada leitura ganha um número, perguntas, entrega e horário próprios. O valor exibido ao lado de cada pedido é a parte daquela leitura no total.

O primeiro pedido identifica a compra no Mercado Pago. Os demais apontam para ele por `cart_id`. Use o identificador numérico do evento no painel para conciliar o pagamento. As referências internas dos demais pedidos incluem um sufixo com o número do pedido. A aprovação verificada precisa cobrir o total. Um pedido já cancelado não é reaberto.

Para pausar novos pedidos, desmarque **Aceitar novos pedidos** e salve. Mantenha o Worker e as notificações ativos para conciliar pagamentos em andamento. Pausar vendas não remove preferências já emitidas. Acompanhe a primeira venda no Mercado Pago e na área administrativa e confira se o total e os pedidos correspondem.

**Estornos** são feitos no Mercado Pago. O estorno parcial acumulado é atribuído da última leitura para a primeira, em ordem de número de pedido. O sistema cancela as reservas atingidas, inclusive se o valor devolvido cobrir somente parte de uma leitura. Confira os casos marcados `partial_refund_requires_review` antes de combinar outra distribuição com o cliente. Um estorno integral ou uma contestação pode interromper todas as reservas da compra.

## Atendimento de emergência

Em **Administração → Serviços**, abra a leitura, marque **Permitir emergência com acréscimo de 50%** e salve. A opção é individual por serviço. Habilitar a seleção não concede autorização de compra.

1. Com uma única leitura no carrinho, a pessoa marca **Atendimento de emergência** e confere o total. Por exemplo, uma leitura de R$ 7,00 passa a R$ 10,50.
2. Se ainda não houver autorização, a pessoa pode abrir o e-mail ou as redes sociais. A seleção por si só não envia mensagens. Confirme se há atendimento disponível antes de autorizar.
3. Em [Autorizações de emergência](https://tarotify.site/admin/pix#emergencias), escolha a conta e a leitura corretas. A autorização vale por 24 horas e para a criação de um único pedido.
4. A pessoa clica em **Verificar autorização** e prossegue com o pedido. O banco revalida a autorização e recalcula o preço. O agendamento depende da confirmação do pagamento. Desmarcar a opção restaura o preço normal antes de criar o pedido.

## Crédito e conta administrativa

A conta administradora também pode iniciar o checkout dos próprios pedidos na área do cliente. No pedido, abra **Como pagar com cartão de crédito?** e clique em **Continuar para escolher crédito**. O atalho usa a mesma preferência do Mercado Pago. A seleção do meio e a autorização da cobrança ocorrem no provedor. A permissão administrativa da Tarotify não concede permissão especial para pagar ao próprio recebedor.

Para testar a integração sem movimentar dinheiro, use o ambiente separado com [contas de teste de comprador e vendedor](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/test-accounts) e siga as [instruções de compra de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/integration-test/test-purchases). Não use os dados de um cartão real para simular pagamentos.

## Pix e cartões

O cliente escolhe o meio no Mercado Pago. A Tarotify envia uma preferência por compra, sem pré-selecionar Pix nem excluir tipos ou bandeiras. Mantém o limite de uma parcela no crédito. O débito depende da elegibilidade do cartão e da transação. Se uma opção estiver ausente, confira os [meios de pagamento](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/additional-settings/payment-methods) disponíveis para a conta e os [custos do checkout](https://www.mercadopago.com.br/ferramentas-para-vender/check-out). Outros meios habilitados pelo provedor podem aparecer.

Envie ao endpoint de abertura somente o ID do pedido. Não solicite número do cartão, validade, CVV nem fotos do cartão por site, mensagem ou e-mail. O checkout hospedado coleta os dados. Uma autorização de cartão sem aprovação final mantém o pedido pendente.

Para homologação isolada, confira os meios visíveis no checkout com credenciais de teste, o preço normal e emergencial, a recusa, o processamento, a aprovação, o estorno e a contestação. Em cada caso, valide o status retornado pela API, a liberação do horário e o cancelamento da reserva. Os testes locais simulam a API e não confirmam quais cartões o provedor aceitará em produção.

## O que foi preparado

- Checkout Pro via Preferences API: uma preferência vinculada ao UUID do pedido principal, com serviço, preço e adicional de emergência calculados no PostgreSQL. Não é necessário cadastrar um link estático para cada leitura.
- A página de pagamento fica no Mercado Pago. O cliente pode escolher Pix, crédito à vista ou débito conforme a oferta para aquela compra.
- Webhook com HMAC-SHA256, conferência do horário da assinatura e consulta autenticada a `GET /v1/payments/{id}`. O status enviado pelo navegador ou pelo corpo da notificação não aprova pedidos.
- Conferência de moeda BRL, valor exato, recebedor, ambiente, identificador e metadados. Somente uma resposta `approved`, sem devolução, libera o agendamento.
- RPCs de conciliação exclusivas de `service_role`, invocadas somente no servidor. RLS e a sessão do usuário continuam protegendo catálogo, conta, arquivos, pedidos e administração.
- Repetições e notificações fora de ordem não duplicam aprovações. Pagamento adicional e pagamento tardio de pedido cancelado aparecem na conciliação para conferência.
- Reembolso verificado, inclusive parcial, bloqueia novos agendamentos e cancela reservas ativas; os valores devolvidos são registrados por diferença. Consulta já concluída preserva seu histórico. Contestação/mediação bloqueia atendimento e exige acompanhamento administrativo. Cancelar no painel não movimenta dinheiro.
- Pedidos antigos de Pix direto mantêm sua conferência manual. O administrador não pode aprovar manualmente pedidos do Mercado Pago nem registrar devolução fictícia para eles.

## 1. Criar a aplicação

1. Entre com a conta vendedora em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app).
2. Crie uma aplicação com o nome **Tarotify**, para pagamentos online em site próprio, usando **Checkout Pro / Preferences API**. Informe `https://tarotify.site` quando solicitado.
3. O titular deve revisar e aceitar pessoalmente eventuais termos e concluir identificação da conta. Não compartilhar senha, token, documento nem chave secreta no chat.
4. Use as credenciais e contas de teste da aplicação em um ambiente isolado, com outro Supabase. Não identificar ambiente pelo prefixo do Access Token: as credenciais de teste também podem começar com `APP_USR`.
5. Para produção, conclua a ativação das credenciais produtivas. Anote o **ID do vendedor/collector_id** que recebe os pagamentos. Ele também pode ser conferido pela consulta autenticada `GET https://api.mercadopago.com/users/me`, executada somente no servidor, sem registrar o token em logs.

Referências oficiais: [criação da aplicação](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/create-application), [contas de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/test-accounts), [produção](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/go-to-production).

## 2. Supabase

As migrations 001–007 formam a base existente. A migration incremental `supabase/migrations/202612130008_mercadopago_checkout.sql` adiciona o provedor ao pedido/pagamento, evidências de conciliação e RPCs protegidas. Nunca reaplicar migrations já existentes. O estado efetivamente aplicado está em `docs/PUBLICACAO-2026-12-13.md`.

No projeto, obtenha a chave privada de servidor em **Settings → API Keys → Secret keys**. Pode ser uma `sb_secret_*` ou a chave legada `service_role`. Cadastre-a **apenas como segredo de execução do Worker**, com o nome `SUPABASE_SECRET_KEY`. A chave pública `sb_publishable_*` continua sendo a única chave Supabase do frontend. A chave de servidor tem poder elevado: não colocar em `NEXT_PUBLIC_*`, Git, arquivos de build públicos, HTML, mensagens ou logs.

O e-mail administrativo autorizado é `tarotify7@gmail.com`. A conta precisa existir no Auth e ter e-mail confirmado; não desabilitar a confirmação para contornar isso. Para uma instalação nova, depois da confirmação, inserir o ID dessa conta em `admin_profiles` pelo SQL Editor. A função `is_admin()` exige essa condição.

## 3. Cloudflare Workers

No Worker **tarotify → Settings → Variables and Secrets**, configure:

| Nome | Tipo | Valor |
|---|---|---|
| `MERCADOPAGO_ENABLED` | variável | `false` até concluir a configuração; depois `true` |
| `MERCADOPAGO_MODE` | variável | `production` no site real; `test` somente no ambiente isolado |
| `MERCADOPAGO_COLLECTOR_ID` | variável | ID numérico do vendedor do mesmo ambiente |
| `MERCADOPAGO_ACCESS_TOKEN` | **Secret** | Access Token da aplicação e ambiente escolhido |
| `MERCADOPAGO_WEBHOOK_SECRET` | **Secret** | Segredo da assinatura gerado na configuração de Webhooks |
| `SUPABASE_SECRET_KEY` | **Secret** | Chave privada do Supabase correspondente |

As variáveis públicas já existentes permanecem: `NEXT_PUBLIC_APP_URL=https://tarotify.site`, URL do Supabase e publishable key. Não é necessária Public Key do Mercado Pago no navegador para esta integração por redirecionamento. Não configurar esses segredos como variáveis públicas de build. O módulo de integração é marcado `server-only`.

O `wrangler.jsonc` usa `keep_vars: true`, mantém o domínio e não inclui credenciais Mercado Pago. Ausência da flag ou de qualquer segredo deixa os novos pagamentos desativados. Uma publicação pelo GitHub não ativa cobranças por conta própria.

## 4. Configurar notificações

Em **Suas integrações → Tarotify → Webhooks**, cadastre a URL produtiva:

```text
https://tarotify.site/api/payments/mercadopago/webhook
```

Selecione eventos de **pagamentos / payment** para Checkout Pro Preferences. Salve e cadastre o segredo gerado no Cloudflare. A preferência também informa essa URL com `source_news=webhooks`. Não usar IPN sem assinatura como prova de pagamento. A aplicação responde 200 após a transação de conciliação; falhas retornam 503 para nova tentativa. Assinaturas ausentes, inválidas ou fora da janela de 15 minutos retornam 401. O relógio do Worker deve estar correto; uma notificação antiga pode ser recuperada pela consulta administrativa autenticada.

O simulador deve usar um ID real de **pagamento de teste compatível com o pedido e o ambiente de teste**. Um ID inventado não deve aprovar nada. A documentação informa que pagamentos com credenciais de teste não enviam notificações automaticamente: use a simulação do painel e a consulta administrativa para verificar a integração. [Notificações oficiais](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/payment-notifications).

## 5. Testar e ativar

1. No ambiente isolado, configure os segredos de teste, habilite MERCADOPAGO_ENABLED e abra vendas em /admin/mercadopago no banco de teste. Crie um cliente confirmado e um pedido. Conferir valor normal e emergência +50%, esta última somente após autorização de disponibilidade.
2. Abrir o checkout e verificar item, valor, recebedor e ambiente. Repetir o clique não pode criar outra preferência.
3. Concluir uma compra de teste com conta compradora de teste. Validar retorno pendente/rejeitado/aprovado. Visitar a URL de retorno com `status=approved` não pode alterar o banco.
4. Simular a notificação assinada ou usar **Admin → Mercado Pago → Consultar pagamento pelo ID**. O servidor consulta a API; informar um ID não equivale a aprovar.
5. Conferir liberação da agenda, vínculo com o titular e recusa de horário sobreposto/link reutilizado. Conferir uma devolução e cancelamento da reserva.
6. Testar a chave errada, outro recebedor, valor errado e ambiente diferente: nenhum pode liberar o pedido.
7. Configurar credenciais produtivas, taxa e meios de pagamento na conta, manter SMTP/agenda válidos, então ativar a flag no Worker. Em **Admin → Mercado Pago**, marque **Aceitar novos pedidos** e salve. Esta opção começa desativada no banco. Para interromper vendas sem parar a conciliação, desmarque a opção e mantenha as credenciais no Worker. Em **Serviços**, habilite emergências por leitura e depois autorize cada cliente em **Emergências e Pix anterior**. Nenhum QR manual é necessário. Homologar uma transação real autorizada pelo titular antes de anunciar vendas. Esta entrega não efetuou pagamentos reais.

## 6. Operação e recuperação

Em `/admin/mercadopago`, o painel exibe configuração, 100 conciliações recentes e checkouts recentes que precisam de conferência. O botão de consulta não cobra nem reembolsa: apenas busca dados oficiais e aplica as mesmas validações do webhook.

Uma queda de rede durante a criação deixa a preferência em conferência, sem gerar outra automaticamente. Use **Recuperar checkout** com o UUID Tarotify: o servidor procura uma única preferência da mesma referência e valida dados antes de reaproveitá-la. Se não houver correspondência única, confira o painel do Mercado Pago; não apague evidências nem reinicie cegamente. Se o prazo de 24 horas acabou, confira pagamentos pendentes, cancele o pedido antigo e oriente nova contratação. Um pagamento tardio do pedido cancelado é sinalizado e não reabre a agenda.

Reembolsos são feitos pelo titular no Mercado Pago. Depois, aguarde o webhook ou consulte novamente o ID do pagamento. Valores no financeiro são brutos menos devoluções registradas; **não representam saldo líquido após tarifas, parcelamento, retenções ou disputas**. Conferir também o extrato do provedor. Não há rotina automática de saque nem de reembolso.

## 7. Publicação e custos

GitHub armazena o código; a Cloudflare executa Next.js/OpenNext e as APIs; Supabase mantém os dados. O diretório de build continua `app`, comando `npm run cf:setup && npm run cf:build`, publicação `npm run cf:deploy`. Manter os nameservers/DNS e domínio `tarotify.site` já conectados; nenhuma troca na Hostinger é necessária nesta alteração. Veja [guia Cloudflare/Hostinger](CLOUDFLARE.md).

Não foram adicionados SDK de pagamento, R2, D1, fila paga ou servidor separado. A integração usa `fetch` e HMAC disponíveis no Worker com `nodejs_compat`. As chamadas ao Mercado Pago e Supabase consomem requisições/CPU da hospedagem; os limites Free continuam aplicáveis e exigem medição real. O Mercado Pago cobra **tarifas por transação**, conforme meio e condições da conta. Verifique a taxa efetiva em Taxas e parcelas antes de ativar. Nenhum plano pago foi contratado. [Tabela oficial de tarifas](https://http2.mlstatic.com/storage/cx-support-fcm-api/fcm-pub-os-prod/content-hub/mdanze/tabela-de-taxas-e-tarifas_072025.pdf).

## Testes locais

```sh
npm ci
npm test
npm run test:integration
npm run lint
npm run typecheck
npm run cf:build
npm run check:cloudflare
npm run test:cloudflare
npm run test:components
```

Os testes de banco usam PostgreSQL isolado e dados sintéticos. Não conectar o teste de integração ao Supabase real. Testes locais não substituem o checkout de teste, assinatura real, entrega SMTP e operação hospedada. As credenciais e a aplicação Mercado Pago ainda são uma etapa do proprietário.
