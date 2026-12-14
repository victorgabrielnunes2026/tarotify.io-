> Histórico da primeira publicação. Consulte a [validação de cartões](VALIDACAO.md) e o [guia de pagamentos](MERCADO-PAGO.md) para a revisão de 14/12/2026.

# Tarotify • Publicação e pagamentos
Publicação em 13/12/2026 · Atualização de e-mail em 14/12/2026 · America/Sao_Paulo

## O que está no ar

O [catálogo da Tarotify](https://tarotify.site/consultas) e o código do Checkout Pro estão no ar. A abertura comercial permanece desligada. O pacote de homologação acrescenta testes e documentação ao código publicado. Não houve novo deploy nesta etapa.

| Recurso | Situação | Verificação |
|---|---|---|
| GitHub e Cloudflare | Publicação confirmada | [508f366 na main](https://github.com/victorgabrielnunes2026/tarotify.io-/commit/508f36690273913ebeb2636f0f82496e6392c172), Worker tarotify, versão b9711c20 com 100% do tráfego após a atualização das variáveis. A base de código foi publicada na versão 73f409bb. O domínio e o DNS foram preservados. |
| Supabase | Migration 008 aplicada | Projeto byychxykyzmwxqtrxwqr. Antes da execução, as duas tabelas novas estavam ausentes. As migrations 006 e 007 já estavam aplicadas. A 008 foi executada em transação pelo SQL Editor. Não reaplicar as migrations nem a carga inicial. Nenhum backup remoto foi extraído nesta etapa. |
| Permissões | Conferidas no banco | RLS ativa nas duas tabelas novas. A função de conciliação está disponível para o servidor. Clientes e visitantes não têm permissão para executá-la. O fluxo antigo de novos pedidos está bloqueado para clientes. |
| Novas contratações | Desativadas | checkout_open() retornou false. O webhook sem dados de pagamento respondeu 503 como previsto para a integração desativada. |
| Site | Verificado sem sessão | A página inicial e o catálogo exibiram Mercado Pago. As 14 páginas de leitura responderam com HTTP 200 e exibiram Mercado Pago, foto e áudio e o adicional de 50% para emergência. A área do cliente, a contratação e a administração de pagamentos direcionaram para /entrar. |
| Dados | Conferidos antes e depois | Zero pedidos, pagamentos e reservas. Nenhuma transação real ou lançamento fictício. |
| Agenda semanal | Configurada e conferida no Supabase | Dez faixas ativas de segunda a sexta, das 08h às 12h e das 13h às 20h, no horário de Brasília. Mantido o intervalo existente de 10 minutos entre consultas. Sábado e domingo sem atendimento regular. |
| E-mail | Domínio verificado e SMTP configurado | O Resend validou os três registros DNS de auth.tarotify.site. O Supabase manteve o remetente Tarotify <conta@auth.tarotify.site> após recarregar o painel. A chave é restrita ao envio pelo subdomínio. |
| Teste de entrega | Entregue pelo Resend | Uma prévia foi aceita pelo servidor de destino. O envio partiu do editor do Resend. Cadastro, confirmação e recuperação de senha pelo Supabase ainda aguardam teste. |
| Administração | Aguardando cadastro confirmado | O endereço indicado ainda não tinha conta na Tarotify no momento da consulta. Nenhum administrador autorizado. |
| Mercado Pago | Aplicação criada | O painel confirmou a criação da Tarotify com Checkout Pro e API de Preferences, separada das outras integrações. A criação incluiu o aceite autorizado da [Declaração de Privacidade](https://www.mercadopago.com.br/privacidade) e dos [Termos e Condições](https://www.mercadopago.com.br/termos-e-condicoes). |
| Notificações | URL de produção cadastrada | Somente o evento Pagamentos (legacy) foi selecionado. O painel confirmou o destino https://tarotify.site/api/payments/mercadopago/webhook e disponibilizou a assinatura. Nenhum evento de teste foi enviado para produção. |
| Credenciais de produção | Ativadas no Mercado Pago | Aplicação Tarotify, setor Outros, domínio https://tarotify.site. Foram aceitos os [termos de integração](https://www.mercadopago.com.br/developers/pt/docs/resources/legal/terms-and-conditions) e a [declaração de privacidade](https://www.mercadopago.com.br/privacidade) com autorização do titular. |
| Configuração do Worker | Publicada e verificada | O ambiente de produção registra quatro segredos criptografados para o token, a assinatura de notificações, o identificador do vendedor e a chave privada do Supabase. O ID do vendedor foi conferido com o do titular da credencial. |
| Recebimento real | Desativado | MERCADOPAGO_MODE=production e MERCADOPAGO_ENABLED=false. O banco também confirmou checkout_open()=false. Nenhuma transação realizada. A entrega de notificações reais e a conciliação ponta a ponta permanecem sem homologação. |
| Verificação do frontend | Sem indícios de chaves privadas na amostra | Conferidos 7 documentos HTML e 18 scripts públicos carregados pelas páginas após a atualização. A verificação procurou padrões de credenciais e nomes de variáveis privadas, sem imprimir valores. Não equivale a uma auditoria completa. |

## Resultados locais da versão Checkout Pro

| Verificação | Resultado |
|---|---|
| Integração com PostgreSQL isolado e respostas simuladas de APIs | 127 verificações aprovadas |
| Vitest | 40 testes aprovados |
| Playwright no Worker local | 30 testes aprovados, computador e celular |
| Playwright de componentes, APIs simuladas | 12 testes aprovados |
| ESLint, TypeScript, build Next.js/OpenNext e simulação do Wrangler | Aprovados |

O banco recusou agendamento sem pagamento, aprovação manual indevida, acesso de terceiros, reutilização do link, valor divergente e sobreposição. Na corrida por um mesmo horário, apenas uma reserva foi aceita. A conciliação processou confirmação verificada simulada, repetição, evento antigo e devolução. O acesso a dados internos de recuperação foi testado separadamente. O teste local não reproduz uma transação da conta vendedora, a entrega SMTP ou os limites de CPU da hospedagem.

As nove verificações acrescentadas exercitam o código de checkout e o recebimento de notificações com autenticação por assinatura. A API do Mercado Pago foi simulada. A aprovação indicada apenas no corpo da mensagem não libera a agenda. O teste também cobre a pausa de almoço, o fim do expediente, o intervalo e o cancelamento da reserva após devolução integral. Nesta etapa foram repetidos os testes de integração, Vitest, TypeScript e ESLint. Os outros resultados são da validação anterior do mesmo código de aplicação.

## Antes de abrir vendas

1. Confira o [histórico de envios](https://resend.com/emails) e os registros do Supabase Auth durante o próximo cadastro real autorizado. Verifique a confirmação e a recuperação de senha no mesmo navegador. Preserve o SMTP já configurado.
2. Cadastre o endereço administrativo indicado em [Entrar](https://tarotify.site/entrar) e confirme o e-mail antes de atribuir privilégios. Confira o UUID antes de conceder acesso. Revise os feriados e a duração das sete leituras novas, inicialmente de 30 minutos.
3. A integração já está configurada em produção com vendas desativadas. Use um projeto Supabase e um Worker isolados para homologação, com credenciais de teste próprias. Preserve a separação entre produção e teste. O [guia de ativação](https://github.com/victorgabrielnunes2026/tarotify.io-/blob/508f36690273913ebeb2636f0f82496e6392c172/app/docs/MERCADO-PAGO.md) descreve a configuração original. Não repita a criação da aplicação ou das chaves.
4. Teste um ambiente isolado antes de abrir as vendas. Confira recebedor, valor, Pix, pagamento pendente, devolução e disponibilidade após aprovação verificada. A revisão de 14/12 remove a preferência por Pix. Confira crédito à vista e débito elegível no próprio Mercado Pago. Confira tarifas na conta antes de ativar. Nenhum plano pago foi contratado.
5. Antes da abertura comercial, valide a entrega privada de foto e áudio, o acréscimo de emergência de 50%, a privacidade e a capacidade da hospedagem. A abertura de pedidos em /admin/mercadopago é uma etapa separada.

## Segurança e manutenção

A chave tarotify_worker_checkout foi criada separadamente no Supabase. A chave padrão foi preservada. O nome da nova chave serve para identificá-la e revogá-la de forma independente. Trata-se de uma [chave de servidor privilegiada](https://supabase.com/docs/guides/api/api-keys) com acesso amplo aos dados do projeto. Mantenha-a em [Secrets da Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/) e proteja o acesso ao painel e ao código que pode ser implantado. Não a use no navegador nem em variáveis de build.

## Se for necessário interromper as vendas

Mantenha o cadastro de novos pedidos fechado. Preserve o webhook e a conciliação dos pagamentos que já existirem. A versão anterior f9a8e092 não processa notificações do Mercado Pago. Consulte o [plano de reversão](https://github.com/victorgabrielnunes2026/tarotify.io-/blob/508f36690273913ebeb2636f0f82496e6392c172/app/docs/BACKUP-E-RESTAURACAO.md) antes de alterar o Worker.

## Conferência em modo de leitura

O resultado esperado corresponde à configuração com vendas fechadas.

~~~sql
select to_regclass('public.mp_checkouts') as tabela,
       public.checkout_open() as vendas_abertas,
       has_function_privilege('authenticated',
         'public.apply_mp_payment(uuid,text,text,boolean,integer,integer,text,timestamptz)',
         'execute') as cliente_pode_conciliar;
-- mp_checkouts | false | false
~~~

Consulte o [guia de e-mail](EMAILS.md), o [manual administrativo](MANUAL-ADMINISTRADOR.md), o [roteiro de homologação](GUIA-DE-HOMOLOGACAO.md), as [instruções de publicação](CLOUDFLARE.md) e o [checklist de abertura](CHECKLIST-LANCAMENTO.md). O [inventário](../../ARQUIVOS-ALTERADOS.txt) inclui as alterações locais. A aplicação executável fica em app. Os HTMLs da raiz são o catálogo estático de referência.
