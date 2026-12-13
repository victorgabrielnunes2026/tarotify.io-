> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Atualização e operação da Tarotify

## 1. Atualizar o Supabase existente

As migrations 006 e 007 foram aplicadas em 13/12/2026. A primeira reforçou permissões, validações, catálogo e contatos. A segunda adicionou métricas, capacidade e uma fila opcional de mensagens.

1. Confira o [registro de publicação](PUBLICACAO-2026-12-13.md) e o projeto correto no SQL Editor. Não reaplique 001–007, seed nem execute db reset. O histórico remoto foi gerenciado manualmente.
2. Faça um [backup protegido](BACKUP-E-RESTAURACAO.md) do banco e dos objetos privados. Ensaie a restauração em outro projeto. Confira as cotas antes de criar ambientes adicionais.
3. Verifique se public.mp_checkouts já existe. Se existir, confira as funções e permissões antes de continuar. Se estiver ausente, revise e execute o arquivo completo supabase/migrations/202612130008_mercadopago_checkout.sql uma única vez, apenas na janela autorizada. O script contém sua própria transação.
4. A 008 retira a permissão para novos pedidos pelo fluxo antigo. Publique em seguida a versão compatível com a abertura de vendas desligada. Teste permissões, autenticação, horários, [pagamentos e notificações](MERCADO-PAGO.md) antes da abertura.

Apenas para um projeto novo e vazio de homologação, a sequência é 001, 002, seed, 003, 004, 005, 006, 007 e 008. Dados de teste devem ficar isolados.

## 2. Ambiente e autenticação

Copie `.env.example` para `.env.local` apenas no computador. Em desenvolvimento, use `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000`. Na Cloudflare, configure as variáveis de build e execução descritas no [guia de publicação](CLOUDFLARE.md).

Use a URL do projeto e a chave **publishable**; a aplicação também aceita chave legada `anon` válida. Nunca inclua chaves privadas ou senhas no cliente. As operações do usuário usam a sessão com RLS. O servidor mantém uma chave privada separada para a integração de pagamentos. As funções de backend são RPCs PostgreSQL e Route Handlers do Next.js; não há servidor adicional nem Edge Function obrigatória.

No Supabase Auth, habilite e-mail/senha e confirmação do e-mail. Configure **Site URL** como `https://tarotify.site`. Autorize `https://tarotify.site/auth/callback` e o callback de recuperação `https://tarotify.site/auth/callback?next=/entrar?recuperar=1`; inclua origens equivalentes de desenvolvimento/homologação apenas quando usadas. Configure SMTP adequado para usuários reais e limites de Auth. O serviço de e-mail padrão é restrito e não substitui SMTP de produção. [Documentação SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

O erro “Origem da solicitação inválida” é tratado por uma lista explícita em `src/lib/trusted-origins.ts`: domínio oficial, `NEXT_PUBLIC_APP_URL` e origens adicionais em `TRUSTED_ORIGINS`, separadas por vírgula. São aceitas origens HTTPS exatas, sem caminho, credenciais, query ou curingas. HTTP localhost é permitido em desenvolvimento ou em preview local explicitamente configurado com `ALLOW_LOCAL_HTTP_ORIGIN=true`; nunca habilite essa opção no Worker hospedado. Cabeçalhos Host e X-Forwarded-Host não ampliam a lista. Não desative a verificação nem adicione `*`. A origem do frontend e os redirects do Supabase são configurações diferentes e ambas devem estar corretas.

## 3. Administrador

Siga o procedimento por UUID e e-mail confirmado do [manual](MANUAL-ADMINISTRADOR.md). O responsável deve identificar a conta correta; o e-mail público de contato não concede privilégios. Nenhuma promoção automática foi implementada. Depois de entrar, abra `/admin/diagnostico` e confira o que está verificado e o que depende de teste externo.

## 4. Serviços e modalidades

| Serviço | Normal | Emergência (+50%) | Duração inicial |
|---|---:|---:|---:|
| 1 pergunta | R$ 7,00 | R$ 10,50 | 10 min |
| 2 perguntas | R$ 15,00 | R$ 22,50 | 15 min |
| 3 perguntas | R$ 30,00 | R$ 45,00 | 20 min |
| Consulta completa | R$ 80,00 | R$ 120,00 | 60 min |
| Templo de Afrodite | R$ 75,00 | R$ 112,50 | 45 min |
| Mandala Anual | R$ 150,00 | R$ 225,00 | 90 min |
| Mandala Mensal | R$ 70,00 | R$ 105,00 | 45 min |
| A Chave dos Caminhos | R$ 35,00 | R$ 52,50 | 30 min* |
| Além do Silêncio | R$ 40,00 | R$ 60,00 | 30 min* |
| Entre Dois Caminhos | R$ 35,00 | R$ 52,50 | 30 min* |
| Quebra de Ciclos | R$ 45,00 | R$ 67,50 | 30 min* |
| Espelho da Alma | R$ 50,00 | R$ 75,00 | 30 min* |
| Destino Profissional | R$ 40,00 | R$ 60,00 | 30 min* |
| Portal das Estrelas | R$ 55,00 | R$ 82,50 | 30 min* |

*A migration histórica 004 usou 30 minutos como duração inicial das sete tiragens; não foi reaplicada. As propostas atuais para revisão são 30/30/30/40/45/30/45 minutos, na ordem da tabela. Não foram aplicadas automaticamente. Revise antes de ativar a contratação. Todos os preços e durações são editados em `/admin/servicos`, sem deploy. Valores são inteiros em centavos. O preço do pedido é calculado no banco e preservado, junto com a duração e a modalidade, mesmo após edição do serviço. A duração reserva tempo para produzir a leitura; não representa chamada ao vivo ou duração garantida dos arquivos.

## 5. Configurar pagamentos

Siga [o guia do Checkout Pro](MERCADO-PAGO.md). Em /admin/mercadopago confira o ambiente, as credenciais, o webhook e a conciliação. Novos pedidos dispensam QR cadastrado. O preço vigente no banco determina o valor de cada nova cobrança. Ative emergência no serviço e autorize o cliente em /admin/pix#emergencias depois de confirmar disponibilidade. A autorização vale para um pedido por até 24 horas.

## 6. Pedido e atendimento

O cliente confirma a conta, escolhe a leitura e abre o checkout pelo pedido. O retorno ao site permite conferir o estado. Apenas a aprovação verificada na API do Mercado Pago libera a agenda. Em caso de atraso, consulte o ID do pagamento em /admin/mercadopago. A revisão de comprovantes em Pedidos aplica-se exclusivamente ao Pix direto anterior.

Após aprovação, o cliente recebe notificação interna e pode clicar **Agendar minha consulta** na sua conta. A plataforma cria um link individual, vinculado à conta, de uso único e válido por 48 horas. Novo link revoga o anterior; o banco guarda somente hash. O administrador também pode gerar um link para encaminhar, mas não é necessário enviar e-mail para liberar a agenda.

Após escolher um horário, a consulta é confirmada. A administração envia foto e áudio privados (até 20 MB por arquivo). Concluir exige ao menos um de cada formato. Só então o cliente acessa os arquivos; URLs assinadas de entrega valem cinco minutos. Comprovantes e QR têm links de um minuto. Uploads passam diretamente ao Supabase Storage; o Worker valida cabeçalho e tamanho sem carregar todo o arquivo na memória.

## 7. Agenda e disponibilidade

Agenda de **um profissional**, com horários exibidos em `America/Sao_Paulo` e instantes armazenados como `timestamptz`. Em `/admin/disponibilidade`, configure faixas semanais, intervalo após consulta, passo dos inícios, antecedência, horizonte e regras de remarcação. Para almoço use duas faixas, sem incluir o intervalo. Duração individual fica em Serviços.

Padrões: intervalo 10 min, passo 15 min, antecedência normal 24 h, horizonte 60 dias, até duas remarcações com antecedência de 24 h, limite de 20 consultas por dia e antecedência de emergência de uma hora. Tudo editável. O limite diário conta consultas agendadas e concluídas. Ajustar regras não cancela compromissos existentes.

Bloqueie feriados, folgas, férias e horários específicos manualmente. Um dia inteiro vai de 00:00 até 00:00 do dia seguinte. Bloqueios conflitantes com reserva ativa são recusados; resolva o compromisso antes. Disponibilidade excepcional abre uma faixa em uma data, com início e fim no mesmo dia. Bloqueios têm prioridade.

A agenda oferece dia, sete dias, mês e lista de próximos atendimentos, com filtros de cliente, serviço, período e estados. Carrega até 1.000 registros no período; reduza o intervalo para volumes maiores. Cada item inclui pedido, nome, serviço, duração, valor, pagamento e observações administrativas. As notas são inacessíveis ao cliente.

O cliente pode remarcar dentro das regras, ou solicitar remarcação pelo formulário de suporte. A troca é transacional: falha no novo horário preserva o anterior. O administrador pode criar reserva manual para um pedido pago ou remarcar pelo pedido, sempre respeitando disponibilidade, duração e conflitos. **Não há exceção para agendar pedido sem pagamento**. Aprovações e reservas não podem ser forçadas pelo frontend.

## 8. Financeiro, notificações e relatórios

Dashboard: recebido hoje, mês e ano; receita bruta, devoluções e saldo do período; ticket médio; pagamentos; clientes; agendadas, concluídas e canceladas; gráficos diários e por serviço; próximos atendimentos. Pedidos pendentes não entram como receita. Indicadores de hoje/mês/ano são brutos pelo calendário de São Paulo; o saldo filtrado subtrai reembolsos pela data de registro. Não é o saldo bancário nem contabilidade fiscal.

Em Financeiro/Pagamentos filtre período, cliente, serviço e situação. O período pode usar criação ou aprovação. Reembolso é registrado no pedido **depois de executar a devolução no banco**, com valor, identificador e motivo. O sistema não movimenta dinheiro. Valores não podem exceder o recebido; a devolução integral cancela reserva ativa e revoga links, preservando o histórico.

CSV usa lotes autenticados de 500 pedidos por requisição, montados no navegador, com período de criação do pedido, pagamentos, agendamentos e reembolsos. Há proteção contra fórmulas. O corte fixa quais pedidos foram criados até o início da exportação; atualizações de estado durante a exportação não constituem um snapshot transacional único.

Notificações internas acompanham pedido, comprovante, aprovação/liberação, rejeição, confirmação, remarcação, cancelamento, conclusão e reembolso. A conta mostra as 30 mais recentes e permite marcar como lidas. A fila externa opcional já está implementada, desativada por padrão. Consulte [EMAILS.md](EMAILS.md). Não há cron ou envio externo habilitado; as notificações internas não dependem dela.

## 9. Segurança, privacidade e manutenção

RLS está habilitada em todas as tabelas da aplicação. Escritas diretas são revogadas; RPCs validam usuário e administrador. Reservas combinam trava transacional, token consumido atomicamente, índice único e exclusão GiST. Novas tabelas: `payment_settings`, `emergency_authorizations`, `availability_exceptions`, `payment_receipts`, `notifications`, `payment_events`, `refunds`, `order_admin_notes`. As tabelas existentes foram reutilizadas.

Não torne buckets públicos. Mantenha as restrições de tamanho/MIME; assinaturas de upload expiram e não devem ser compartilhadas. Validação de cabeçalho não é antivírus. PDFs são entregues como download, não incorporados como HTML. Trate anexos com as precauções usuais. Limpeza de uploads abandonados deve preservar arquivos referenciados por pedidos e entregas.

Solicitações de acesso, correção e exclusão ficam em Suporte e privacidade. Marcar “atendida” não apaga registros automaticamente: o responsável verifica identidade, deveres de conservação e executa o procedimento adequado. Defina identificação legal do controlador, retenção e canais de atendimento antes da operação. A política é uma base operacional que requer revisão conforme o negócio; código sozinho não comprova conformidade integral. Não envie dados de clientes, recibos ou exports reais ao GitHub.

## 10. Verificação antes de publicar

Siga [VALIDACAO.md](VALIDACAO.md) e o [guia Cloudflare](CLOUDFLARE.md). Teste em homologação cadastro, confirmação de e-mail, login/logout, Checkout Pro, envio de arquivos privados, aprovação verificada e recusa, dois clientes disputando horário, privacidade de arquivos, remarcação, emergência e reembolso. Os testes locais não substituem a integração na sua conta hospedada. Publique somente com autorização do responsável.

## 11. Apresentação, capacidade e limites

`/admin/comercial` edita categorias, ordem, destaques, instruções e contatos. Imagem é um caminho de asset local existente em `/imagens/`, não um upload de catálogo. Para fotografia nova, inclua o arquivo autorizado em `public/imagens` e publique em revisão própria. Não foi fornecida fotografia de Victor; nenhum retrato ou credencial foi inventado.

A home exibe destaques configurados; sem configuração anterior, Consulta completa é o destaque padrão. Ative A Chave dos Caminhos manualmente para apresentá-la como tiragem exclusiva. A busca/categorias e o assistente recomendam somente consultas existentes e ativas; não há diagnóstico nem promessa de resultado.

O dashboard filtra receita, devoluções, ticket, clientes pagantes/recorrentes, concluídas e gráficos por período/serviço. Hoje/mês/ano, totais de cadastro/pendências/agenda, próximos atendimentos e capacidade são globais, conforme os rótulos. Recorrente significa duas compras pagas no período e serviço selecionados; não é recorrência vitalícia. CSV usa período de criação e todos os serviços; não é o mesmo recorte do gráfico por aprovação.

Capacidade une faixas semanais e excepcionais, remove bloqueios e mede interseção com reservas agendadas/concluídas incluindo intervalo. Até 93 dias; minutos livres não equivalem a slots reserváveis. Sem expediente, percentual fica indisponível. Sem dados não se inventa ocupação.

A linha do tempo usa os estados reais; “horário iniciado” é inferido do horário, não afirma que Victor já executou a leitura. Áudio privado tem player e link alternativo; após expiração da assinatura, recarregue o pedido autenticado. Homologue reprodução real em celulares.

Avaliações, cupons, pontos, recompensas, indicação e analytics permanecem pendentes das etapas expressamente condicionadas à homologação/compatibilidade Pix. Não existem avaliações ou rastreadores fictícios. Links UTM são exemplos, não medição de conversões.
