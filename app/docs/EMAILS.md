# SMTP e mensagens comerciais

## Situação em 14/12/2026

O Resend verificou `auth.tarotify.site` e habilitou o envio na região de São Paulo. A Cloudflare publicou os três registros de envio abaixo. Os registros do domínio principal, o Worker e os servidores de nomes foram preservados.

| Nome relativo a tarotify.site | Tipo | Conteúdo |
| --- | --- | --- |
| resend._domainkey.auth | TXT | Chave pública DKIM conferida no painel do Resend |
| rsend.auth | CNAME | rsend-sae1.forge.rmta.net |
| send.auth | CNAME | send.forge.rmta.net |

Os dois CNAME usam **DNS only**. O Supabase confirmou a atualização do SMTP e manteve a configuração após recarregar o painel. A chave tem permissão de envio apenas para `auth.tarotify.site`. O Supabase indicou um limite inicial de 30 e-mails por hora ao ativar o SMTP personalizado. Os limites do Resend também se aplicam.

O Resend registrou a entrega de uma única prévia de **Tarotify | Teste de entrega de e-mail**, enviada pelo editor para o endereço autorizado. O rascunho privado **Tarotify - Teste de entrega** ficou sem publicação. A entrega confirma a aceitação pelo servidor de destino. A prévia não passou pelo Supabase e não comprova leitura, chegada à caixa principal ou funcionamento dos links do site.

### Entrega no Gmail

Na verificação de 14/12/2026, o original da prévia passou nas verificações SPF, DKIM e DMARC. A mensagem já estava na caixa de entrada quando foi examinada, após relato de spam. A causa inicial é desconhecida. O resultado da prévia não equivale a uma garantia de entrega futura. Não afrouxe a política DMARC nem duplique SPF. Consulte as [diretrizes do Gmail](https://support.google.com/mail/answer/81126?hl=pt-BR).

Os modelos de cadastro, recuperação e alteração de e-mail em `supabase/templates` usam um único link gerado pelo Supabase, instruções específicas em português e HTML sem imagens remotas. Mantenha o rastreamento de cliques desligado. As configurações do projeto ficam no painel do Supabase e são independentes do deploy do Worker.

### Próxima validação pelo titular

1. Abra [Entrar](https://tarotify.site/entrar), escolha **Criar uma conta** e cadastre o e-mail do titular com uma senha privada.
2. Abra a confirmação no mesmo navegador, verifique o retorno ao site e confira a conta confirmada no Supabase. Em caso de falha, compare os registros do Supabase Auth com o histórico do Resend. Não compartilhe links, códigos ou senhas.
3. Use **Esqueci minha senha** para verificar a recuperação. A concessão de privilégios administrativos é separada do cadastro e exige confirmar o identificador da conta.

### Referência para reconfiguração

A configuração já foi aplicada ao projeto atual. Não repita a criação dos registros ou da chave durante a validação.

1. Em Domains, abra `auth.tarotify.site` no Resend. Após autorização, copie para a zona `tarotify.site` na Cloudflare o TXT de assinatura e os dois CNAME de envio indicados pelo painel. Copie os valores atuais do provedor. Use **DNS only** nos CNAME. Preserve os registros do domínio principal, o Worker e os servidores de nomes.
2. Confira os três registros no Resend e aguarde a verificação. Mantenha o rastreamento desativado para preservar os links de autenticação.
3. Gere uma chave com permissão exclusiva de envio para esse subdomínio. Configure o [SMTP no Supabase](https://supabase.com/dashboard/project/byychxykyzmwxqtrxwqr/auth/smtp) com remetente `Tarotify <conta@auth.tarotify.site>`, servidor `smtp.resend.com`, porta `465`, usuário `resend` e a chave no campo de senha. Consulte as [instruções do provedor](https://resend.com/docs/send-with-supabase-smtp).
4. Valide envio, recebimento e retorno ao site no navegador que iniciou o cadastro. Confirme a recuperação de senha. Se houver falha, confira os logs de autenticação e de entrega antes de repetir. Se precisar interromper o envio personalizado, desative o SMTP personalizado, revogue a chave dedicada e mantenha a confirmação de conta habilitada. O serviço padrão tem restrições de destinatário.

## Supabase Auth

O [SMTP padrão do Supabase](https://supabase.com/docs/guides/auth/testing-auth-flows) restringe destinatários à equipe e tem limite de duas mensagens por hora. A Tarotify usa SMTP personalizado. O plano gratuito do Resend tem limite de 3.000 mensagens por mês e 100 por dia. Nenhum plano pago foi contratado. Fontes: [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Resend](https://resend.com/pricing).

1. Escolha o fornecedor, verifique franquia, remetente autorizado e políticas. Cadastre o domínio de envio seguindo exatamente os registros fornecidos. Preserve DNS do site; não duplique registros SPF nem remova MX/DMARC sem analisar. A zona anteriormente tinha SPF restritivo e MX nulo: remetente de domínio próprio exige revisão específica, não basta trocar o nome exibido.
2. No Supabase → Authentication → Email/SMTP, configure host, porta, usuário, senha e endereço/nome do remetente. Senha SMTP fica ali; não vai no frontend, GitHub, wrangler.jsonc ou arquivo distribuído.
3. Mantenha confirmação de cadastro e troca segura de e-mail habilitadas. Site URL: `https://tarotify.site`. Redirects exatos: `/auth/callback` e `/auth/callback?next=/entrar?recuperar=1` no domínio. Cadastre URLs de homologação apenas quando forem usadas; sem curingas amplos.
4. Copie os HTMLs de `supabase/templates/confirmation.html`, `recovery.html` e `email-change.html` para os respectivos modelos do Supabase. Preserve `{{ .ConfirmationURL }}`: contém o link de verificação gerado pelo provedor. Não substitua por link estático.
5. Faça cadastro e recuperação no mesmo navegador da solicitação para preservar PKCE. Teste confirmação, expiração, reutilização, caixa de spam, celular e alteração segura de e-mail. O callback aceita apenas os destinos internos previstos; texto externo não vira redirect.
6. Ajuste limites do Supabase e do fornecedor. Falhas/latência não devem revelar se um e-mail possui conta. O painel público não consegue confirmar SMTP: só um envio e recebimento reais validam entrega.

## Fila transacional opcional

Notificações internas continuam independentes. Migration 007 cria fila desativada. Eventos suportados: pedido, comprovante, aprovação/rejeição, agendamento, remarcação/cancelamento, lembrete, conclusão e reembolso. Não há importação automática de eventos anteriores à ativação.

Configure três valores **somente no servidor**:

| Variável | Uso |
|---|---|
| TRANSACTIONAL_EMAIL_ENABLED | `false` por padrão; `true` só após homologação |
| MAIL_HTTP_ENDPOINT | HTTPS de um adapter confiável, sem credenciais na URL |
| MAIL_HTTP_TOKEN | Secret no Worker, nunca NEXT_PUBLIC nem versionado |

O adapter de transporte em `src/lib/mail.ts` é neutro. Não aponte diretamente para uma API comercial incompatível: é necessário implementar/hospedar ou fornecer um endpoint que cumpra o contrato abaixo. Essa infraestrutura externa está pendente; nenhuma Edge Function paga ou servidor obrigatório foi criado.

Contrato: POST JSON `{to,subject,text,html}`, `Authorization: Bearer ...` e `Idempotency-Key: UUID do job`. O receptor deve autenticar, persistir a deduplicação desse UUID antes do envio e assegurar uma única aceitação; devolver **204** após aceitar de forma durável. Repetir a mesma chave não pode gerar outra mensagem. Credenciais/remetente do fornecedor ficam no receptor. Não registrar corpo integral. O conteúdo enviado não inclui perguntas, contexto, comprovantes, referências bancárias, fotos ou notas; contém destinatário e link privado do pedido, acessível após login.

400/401/403/404/422/429 representam rejeição conhecida somente se o receptor garantir que não houve aceitação. Timeout, rede, 5xx ou outra resposta ficam `uncertain`; 204 fica `sent`, que não significa entregue na caixa de entrada. Uma falha depois da aceitação não pode ser resolvida com reenvio cego.

Em `/admin/emails`, habilite enfileiramento de eventos futuros, depois processe lote de até cinco itens. API exige sessão administrativa, CSRF e configurações. Locks SKIP LOCKED evitam que dois processos reivindiquem o mesmo item; claim_id protege confirmação duplicada. Claims sem confirmação por cinco minutos tornam-se incertos na próxima execução. Repetição manual disponível apenas para `failed` com menos de cinco tentativas. Incertos exigem conciliação com o receptor e correção auditada; não há botão que os envie novamente.

Lembretes das próximas 24 horas são criados ao processar lote; não há cron automático. Chave combina reserva e início, evitando duplicação para o mesmo horário. Cancelamentos/remarcações/horários vencidos são suprimidos antes da reivindicação. Alteração após reivindicação ainda pode ocorrer: a mensagem é genérica e orienta conferir a situação atual no pedido, sem afirmar o horário antigo. Destinatário sem confirmação fica pendente sem consumir tentativa.

Desligar a fila/variável impede novos envios. Antes de reativar, revise pendências antigas. Não há agendamento de lembretes, tracking de abertura ou marketing ativo. Métricas de bounce/entrega exigem integração adicional autorizada com o fornecedor. Nunca afirmar garantia absoluta de envio único entre sistemas distribuídos.
