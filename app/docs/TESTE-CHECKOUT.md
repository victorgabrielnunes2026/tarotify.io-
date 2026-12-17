# Tarotify | Prévia da agenda e compra de teste

## Antes de pagar

Na página de uma leitura, abra **Ver horários disponíveis**. A prévia mostra os dias disponíveis, os horários de Brasília e a duração usada no cálculo. O botão de próxima semana permite consultar o período aberto pela administração. A seleção de emergência no carrinho refaz a consulta considerando a antecedência própria dessa modalidade.

Cada leitura no carrinho exige um horário. Consulte também [solicitações e confirmação](AGENDA-011.md). Depois de criar o pedido, a prévia usa a duração registrada na compra e exige a sessão do titular. Horários de leituras diferentes podem coincidir e não representam vagas simultaneamente garantidas. Somente após a aprovação do pagamento é possível reservar de fato.

A implantação requer a migration incremental 010, após 009, em Supabase → SQL Editor. Antes de aplicar, verifique se a função já existe com o comando abaixo.

~~~sql
select to_regprocedure('public.preview_slots(uuid,uuid,integer,boolean)');
~~~

Se for nulo, abra o arquivo 202612140010_availability_preview.sql na pasta supabase/migrations e execute uma vez no projeto correto, com autorização do responsável. A função interna de validação é compartilhada com o agendamento. A função aberta para visitantes retorna apenas datas, duração, modalidade e horários de serviços ativos. O endpoint POST /api/disponibilidade não aceita um preço, um cliente ou uma duração. A resposta é privada e sem cache.

## Teste isolado com o Mercado Pago

Este teste usa o código da Tarotify para criar uma preferência e conferir o pagamento no Mercado Pago. O banco é um PostgreSQL de teste local. Os pedidos da loja e os horários reais ficam intactos. O ensaio local comum com npm run test:integration usa apenas respostas simuladas e não confirma a operação do provedor.

1. Em [Suas integrações](https://www.mercadopago.com.br/developers/panel/app), selecione Tarotify. Verifique as [contas de teste](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/integration-test/introduction) de vendedor e comprador do Brasil.
2. Com as dependências instaladas na pasta app, abra o PowerShell e execute o comando abaixo. Use somente o Access Token de **Teste** quando a entrada protegida for exibida. Não cole o valor em mensagens, arquivos, commits ou comandos. A variável é temporária. O teste interrompe a operação antes de gerar a preferência se o vendedor não for identificado como usuário de teste brasileiro.
3. Abra o link do sandbox gerado pelo teste em uma janela anônima do Chrome. Use o comprador de teste, os [dados de cartão e cenário de aprovação oficiais](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-preferences/integration-test/test-purchases). Confira 1 pergunta por R$ 7,00. Nunca use um cartão real nem a conta vendedora para validar a compra.
4. Por dez minutos, o processo procura uma aprovação de teste vinculada ao UUID local. Ele consulta o pagamento por ID, valida ambiente, moeda, valor, recebedor e metadados, repete a conciliação e tenta confirmar o horário escolhido com um administrador no banco de teste. Somente o resultado final positivo do processo com o provedor confirma essa etapa.

~~~powershell
.\scripts\test-checkout.ps1
~~~

A execução local omite os endereços de retorno e notificação para não enviar eventos de teste à loja. O recebimento de um webhook externo exige uma implantação de homologação com URL HTTPS, segredo próprio e banco isolado. A suíte local exercita a assinatura, falhas, notificações repetidas, estorno, contestação e bloqueio de agenda sem aprovação.

## Conciliação de pedidos antigos

Um checkout expirado sem evento indica ausência de confirmação no sistema. Antes de iniciar outra compra, confira a atividade do vendedor. Se encontrar um pagamento, use o identificador do Mercado Pago em Administração → Mercado Pago → Consultar novamente. A API deve confirmar o recebimento. Nunca use comprovante ou retorno do navegador para aprovar o pedido.
