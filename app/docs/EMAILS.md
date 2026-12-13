# SMTP e mensagens comerciais

Estado: preparados no código; sem provedor configurado, DNS de e-mail alterado ou mensagem real enviada nesta revisão.

## Supabase Auth

O SMTP padrão é restrito a testes e membros autorizados, com limite divulgado de duas mensagens/hora; custom SMTP funciona também no plano gratuito. Configure um fornecedor com franquia compatível. Resend é uma opção, não uma dependência: sua tabela consultada em 12/12/2026 informa 3.000/mês e 100/dia no Free. Nenhuma assinatura foi contratada. Fontes: [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Resend](https://resend.com/pricing).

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
