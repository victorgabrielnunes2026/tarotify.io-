# Atualização e operação da Tarotify

Esta entrega amplia a aplicação existente em `app/`, preservando Next.js, Supabase, Cloudflare Workers e `https://tarotify.site`. Não é necessário recriar o banco. Não foram executadas migrations nem alterações na produção durante a preparação do código.

## 1. Atualizar o Supabase existente

Confirme primeiro, no seu projeto correto, quais migrations já foram aplicadas. As migrations `202612090001_platform.sql` e `202612090002_storage.sql` permanecem inalteradas em relação à branch principal. Não execute essas duas novamente em um banco existente. Não execute `supabase db reset` em produção.

1. Exporte uma cópia protegida do banco e dos arquivos relevantes antes da atualização. Não coloque dados reais no GitHub. Verifique a restauração em ambiente separado.
2. Aplique e homologue a atualização primeiro em um projeto separado com a estrutura atual, sem copiar dados pessoais desnecessários.
3. No **SQL Editor do Supabase**, execute os arquivos completos, em ordem:
   - `supabase/migrations/202612100003_platform_enhancements.sql`
   - `supabase/migrations/202612100004_new_readings.sql`
   - `supabase/migrations/202612100005_private_payment_files.sql`
4. Execute uma vez cada arquivo. Registre a versão aplicada. Se já usa Supabase CLI e histórico de migrations, mantenha o histórico existente sincronizado; não misture execução manual e `db push` sem conferir o estado. O guia usa SQL Editor para não assumir o histórico da sua conta.
5. A migration 003 acrescenta colunas e tabelas, preserva preços de pedidos antigos, cria regras de emergência, notificações, capacidade diária, disponibilidade excepcional, reembolsos e funções protegidas. Revoga a RPC antiga `place_order` e habilita `place_order_v2`.
6. A 004 acrescenta as sete novas tiragens com 30 minutos iniciais. Conflitos são ignorados: serviços, preços e IDs existentes não são sobrescritos.
7. A 005 cria/configura buckets **privados** `receipts` (10 MB) e `pix-qr` (5 MB), políticas e registro dos arquivos. O bucket anterior `consultations` continua privado, com limite de 20 MB.
8. Coordene a migration 003 com a publicação do novo código em uma janela de manutenção: o frontend anterior chama a RPC revogada e não cria novos pedidos após a migration. O código novo exige as novas colunas. Pedidos e reservas existentes permanecem no banco. Não reverta o banco com DROP; se houver falha, mantenha as contratações suspensas e corrija com outra migration incremental.

Em instalação nova: aplique 001, 002 e o `seed.sql` original; depois 003, 004 e 005. O seed contém somente os sete serviços iniciais. Nenhum usuário, Pix, transferência ou horário fictício é inserido. Não rode fixtures dos testes no Supabase real.

## 2. Ambiente e autenticação

Copie `.env.example` para `.env.local` apenas no computador. Em desenvolvimento, use `NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000`. Na Cloudflare, configure as variáveis de build e execução descritas no [guia de publicação](CLOUDFLARE.md).

Use a URL do projeto e a chave **publishable**; a aplicação também aceita chave legada `anon` válida. Nunca use `service_role`, chave `sb_secret`, senha do banco ou token administrativo. As chamadas ao Supabase usam a sessão do usuário e políticas RLS. As funções de backend são RPCs PostgreSQL e Route Handlers do Next.js; não há servidor adicional nem Edge Function obrigatória.

No Supabase Auth, habilite e-mail/senha e confirmação do e-mail. Configure **Site URL** como `https://tarotify.site`. Autorize `https://tarotify.site/auth/callback` e o callback de recuperação `https://tarotify.site/auth/callback?next=/entrar?recuperar=1`; inclua origens equivalentes de desenvolvimento/homologação apenas quando usadas. Configure SMTP adequado para usuários reais e limites de Auth. O serviço de e-mail padrão é restrito e não substitui SMTP de produção. [Documentação SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

O erro “Origem da solicitação inválida” é tratado por uma lista explícita em `src/lib/trusted-origins.ts`: domínio oficial, `NEXT_PUBLIC_APP_URL` e origens adicionais em `TRUSTED_ORIGINS`, separadas por vírgula. São aceitas origens HTTPS exatas, sem caminho, credenciais, query ou curingas. HTTP localhost é permitido em desenvolvimento ou em preview local explicitamente configurado com `ALLOW_LOCAL_HTTP_ORIGIN=true`; nunca habilite essa opção no Worker hospedado. Cabeçalhos Host e X-Forwarded-Host não ampliam a lista. Não desative a verificação nem adicione `*`. A origem do frontend e os redirects do Supabase são configurações diferentes e ambas devem estar corretas.

## 3. Administrador

Cadastre a conta pelo site e confirme o e-mail. No SQL Editor, como proprietário do projeto, substitua o marcador pelo endereço confirmado do administrador:

```sql
insert into public.admin_profiles(user_id)
select id from auth.users
where email = 'EMAIL_CONFIRMADO_DO_ADMIN'
  and email_confirmed_at is not null
on conflict do nothing;
```

Confira o usuário inserido e entre em `/admin`. O endereço público tarotify7@gmail.com não ganha permissão automaticamente. Clientes não podem inserir administradores, aprovar pagamentos, alterar preços/status, consultar auditoria ou acessar dados de outra conta. Para revogar acesso, o proprietário remove apenas a autorização correspondente em `admin_profiles`.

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

*As sete durações novas não foram informadas; 30 minutos é uma configuração inicial editável. Revise antes de ativar a contratação. Todos os preços e durações são editados em `/admin/servicos`, sem deploy. Valores são inteiros em centavos. O preço do pedido é calculado no banco e preservado, junto com a duração e o Pix, mesmo após edição do serviço. A duração reserva tempo para produzir a leitura; não representa chamada ao vivo ou duração garantida dos arquivos.

## 5. Cadastrar Pix e imagens

1. Abra `/admin/pix`. Salve a chave Pix, instruções gerais e ativação. A chave de referência fica restrita à administração; o cliente paga pelo código do pedido.
2. Para cada serviço, gere no Nubank o **Pix Copia e Cola estático com valor fixo**. Copie integralmente, informe o favorecido e ative o Pix desse serviço. Códigos dinâmicos, sem valor, corrompidos ou com valor diferente são recusados. O CRC valida integridade, não prova titularidade: confira favorecido e conta no banco.
3. Salve primeiro o código. Depois envie a imagem correspondente do QR Code (JPG, PNG ou WEBP, até 5 MB). Abra o arquivo cadastrado e confira no app bancário se imagem e Copia e Cola apontam ao mesmo favorecido e valor. A aplicação também desenha um QR fiel ao payload e oferece a imagem original para acesso privado.
4. Ao trocar o código, a associação da imagem é limpa para novos pedidos. Ao alterar preço, configure novo Pix; a modalidade de emergência é desabilitada até cadastrar seu código atualizado. Pedidos anteriores preservam suas instruções e imagens.
5. Para emergência, cadastre um **segundo Pix**, com exatamente o preço normal +50%, e ative a modalidade. Antes de o cliente contratar, confira a disponibilidade e autorize sua conta para o serviço em `/admin/pix`. A autorização vale por 24 horas, para um único pedido. Ela não bloqueia um horário nem aprova pagamento. O agendamento posterior continua respeitando a disponibilidade real.

Desativar Pix global ou por serviço impede novos pedidos, mas não modifica cobranças já criadas. O botão opcional de WhatsApp só aparece se `RECEIPT_WHATSAPP` tiver o número real com DDI e DDD. Contatos padrão: e-mail e redes sociais.

## 6. Pedido, comprovante e atendimento

O cliente cria conta, escolhe o serviço e cria o pedido com identificador único. Paga o Pix e anexa comprovante privado em imagem ou PDF (até 10 MB). O pedido permanece pendente. Há alternativas de envio pelo e-mail e, se configurado, WhatsApp; informar envio externo também não aprova pagamento.

Em Pedidos ou Pagamentos, abra o pedido e o comprovante. Confira o **crédito efetivo no Nubank**, valor e pagador. Aprove informando o identificador real da transferência, ou rejeite com motivo. Uma referência bancária não pode aprovar dois pedidos. O histórico registra decisão, responsável, data e motivo. Depois da rejeição o pedido continua pendente, permitindo nova comprovação e revisão.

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

Notificações internas acompanham pedido, comprovante, aprovação/liberação, rejeição, confirmação, remarcação, cancelamento, conclusão e reembolso. A conta mostra as 30 mais recentes e permite marcar como lidas. Eventos e IDs podem servir à futura integração de mensagens com idempotência e controle de entrega; não há envio automático externo nem fornecedor pago obrigatório nesta versão.

## 9. Segurança, privacidade e manutenção

RLS está habilitada em todas as tabelas da aplicação. Escritas diretas são revogadas; RPCs validam usuário e administrador. Reservas combinam trava transacional, token consumido atomicamente, índice único e exclusão GiST. Novas tabelas: `payment_settings`, `emergency_authorizations`, `availability_exceptions`, `payment_receipts`, `notifications`, `payment_events`, `refunds`, `order_admin_notes`. As tabelas existentes foram reutilizadas.

Não torne buckets públicos. Mantenha as restrições de tamanho/MIME; assinaturas de upload expiram e não devem ser compartilhadas. Validação de cabeçalho não é antivírus. PDFs são entregues como download, não incorporados como HTML. Trate anexos com as precauções usuais. Limpeza de uploads abandonados deve preservar arquivos referenciados por pedidos e entregas.

Solicitações de acesso, correção e exclusão ficam em Suporte e privacidade. Marcar “atendida” não apaga registros automaticamente: o responsável verifica identidade, deveres de conservação e executa o procedimento adequado. Defina identificação legal do controlador, retenção e canais de atendimento antes da operação. A política é uma base operacional que requer revisão conforme o negócio; código sozinho não comprova conformidade integral. Não envie dados de clientes, recibos ou exports reais ao GitHub.

## 10. Verificação antes de publicar

Siga [VALIDACAO.md](VALIDACAO.md) e o [guia Cloudflare](CLOUDFLARE.md). Teste em homologação cadastro, confirmação de e-mail, login/logout, Pix original, upload, aprovação/rejeição, dois clientes disputando horário, privacidade de arquivos, remarcação, emergência e reembolso. Os testes locais não substituem a integração na sua conta hospedada. Publique somente com autorização do responsável.
