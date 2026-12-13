# Tarotify • Publicação e pagamentos
13 de dezembro de 2026 · America/Sao_Paulo

## O que está no ar

O [catálogo](https://tarotify.site/consultas) está publicado. A abertura comercial segue pendente. A versão em produção ainda tem o fluxo de Pix anterior. A versão do Checkout Pro neste pacote foi testada localmente e mantém novas vendas fechadas por padrão.

| Recurso | Situação | Evidência e limite |
|---|---|---|
| Catálogo público | Implementado e homologado em produção no escopo verificado | 14 leituras em /consultas, página inicial, detalhe de 1 pergunta, entrada e contatos responderam. |
| GitHub e Cloudflare | Publicação verificada | [4a9a2b8 na main](https://github.com/victorgabrielnunes2026/tarotify.io-/commit/4a9a2b837461c7475b003df2721587b81e8225c5), Worker tarotify, versão f9a8e092 com 100% do tráfego. Build em 1 min e 45 s. Domínio e DNS preservados. |
| Supabase 006 e 007 | Aplicadas em produção | SQL Editor do projeto byychxykyzmwxqtrxwqr, transação concluída. Tabelas site_settings e mail_outbox verificadas. Sem reaplicar 001 a 005 ou seed. Não foi extraído backup remoto nesta etapa. |
| Acesso sem sessão | Verificado em produção | /admin, /conta e /contratar/uma-pergunta encaminharam para /entrar. Isso cobre apenas o visitante sem sessão. |
| Login e administração | Implementados e aguardando configuração | Cadastro e confirmação de e-mail habilitados. Domínio, retorno e recuperação configurados. Nenhum usuário ativo identificado com o e-mail administrativo indicado. Nenhum privilégio concedido. |
| E-mails de cadastro e recuperação | Bloqueados por dependência externa para o público | Sem SMTP próprio. O [envio padrão do Supabase](https://supabase.com/docs/guides/auth/auth-smtp) restringe os destinatários à equipe do projeto. |
| Agenda e entregas | Implementadas e testadas localmente | Zero faixas semanais ativas durante a consulta. Faltam expediente, clientes confirmados e entrega privada de foto e áudio em ambiente hospedado. |
| Checkout Pro e migration 008 | Implementados e testados localmente | Tabela mp_checkouts ausente em produção na consulta. A atualização está separada da versão comercial publicada. Aplicação no banco e publicação desta etapa aguardam autorização específica. |
| Pagamento real | Bloqueado por dependência externa | Falta entrar na conta vendedora, criar a aplicação, configurar os segredos e o webhook e testar com o provedor. Nenhum pagamento, saque ou reembolso real foi feito. |
| Funcionalidades comerciais futuras | Pendentes | Avaliações, fidelidade, indicações, cupons e métricas de aquisição continuam condicionados às etapas anteriores, conforme [relatório da revisão](RELATORIO-ENTREGA.md). |

## Resultados locais da versão Checkout Pro

| Verificação | Resultado |
|---|---|
| PostgreSQL isolado com dados sintéticos | 118 verificações aprovadas |
| Vitest | 40 testes aprovados |
| Playwright no Worker local | 30 testes aprovados, computador e celular |
| Playwright de componentes, APIs simuladas | 12 testes aprovados |
| ESLint, TypeScript, build Next.js/OpenNext e simulação do Wrangler | Aprovados |

O banco recusou agendamento sem pagamento, aprovação manual indevida, acesso de terceiros, reutilização do link, valor divergente e sobreposição. Na corrida por um mesmo horário, apenas uma reserva foi aceita. A conciliação processou confirmação verificada simulada, repetição, evento antigo e devolução. O acesso a dados internos de recuperação foi testado separadamente. O teste local não reproduz uma transação da conta vendedora, a entrega SMTP ou os limites de CPU da hospedagem.

## Como concluir

1. Configure o [SMTP do projeto](https://supabase.com/dashboard/project/byychxykyzmwxqtrxwqr/auth/smtp) conforme [EMAILS.md](EMAILS.md). Teste confirmação e recuperação com autorização. Não remova a confirmação de e-mail para contornar falha de entrega.
2. Cadastre tarotify7@gmail.com em [Entrar](https://tarotify.site/entrar), confirme a conta e confira o UUID. Siga o [manual](MANUAL-ADMINISTRADOR.md) para atribuição administrativa autorizada. Cadastre os horários reais em America/Sao_Paulo, bloqueios e intervalos. Revise preços e duração das sete novas leituras, inicialmente de 30 minutos.
3. Faça [backup e ensaio de restauração](BACKUP-E-RESTAURACAO.md). Valide a 008 em ambiente separado. No projeto existente, execute somente a [migration 008](../supabase/migrations/202612130008_mercadopago_checkout.sql) na janela autorizada. Confira o resultado esperado abaixo no SQL Editor após a transação.

~~~sql
select to_regclass('public.mp_checkouts') as tabela,
       public.checkout_open() as vendas_abertas,
       has_function_privilege('authenticated',
         'public.apply_mp_payment(uuid,text,text,boolean,integer,integer,text,timestamptz)',
         'execute') as cliente_pode_conciliar;
-- mp_checkouts | false | false
~~~

4. Publique o código compatível pela main conforme [Cloudflare e GitHub](CLOUDFLARE.md). A raiz é app. Não altere os nameservers já conectados. Mantenha a abertura desligada e valide rotas públicas e privadas.
5. Siga [Mercado Pago](MERCADO-PAGO.md) para criar a aplicação, cadastrar segredos de execução, testar a assinatura e conferir tarifas por transação. O Pix é pré-selecionado. O provedor pode oferecer outros meios habilitados. A escolha de uma leitura cria uma cobrança vinculada ao pedido, inclusive emergência com acréscimo de 50% após autorização.
6. Execute o [roteiro de homologação](GUIA-DE-HOMOLOGACAO.md) e o [checklist de abertura](CHECKLIST-LANCAMENTO.md). Verifique entrega, devoluções, privacidade, carga e limites gratuitos antes do aceite comercial. Não houve contratação de plano pago.
7. Para interromper a operação, feche vendas no painel e preserve a conciliação. Retornar o Worker à versão anterior isoladamente interrompe webhooks. Siga o [procedimento de reversão](BACKUP-E-RESTAURACAO.md).

O [inventário](../../ARQUIVOS-ALTERADOS.txt) lista os arquivos das duas etapas. A aplicação executável fica em app. Os HTMLs da raiz constituem o catálogo estático de referência.
