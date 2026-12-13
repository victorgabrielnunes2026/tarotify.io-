> Atualização de 13/12/2026: para novos pagamentos, siga [MERCADO-PAGO.md](MERCADO-PAGO.md). As referências a Pix direto/conferência manual abaixo são do fluxo anterior. A conciliação Checkout Pro usa uma chave Supabase privada **somente no servidor**, nunca no frontend. Consulte o [estado da publicação](PUBLICACAO-2026-12-13.md); registros de testes anteriores são históricos.

# Manual do administrador

A versão publicada em 13/12 inclui o diagnóstico de pendências. A seção Mercado Pago depende da atualização 008 e do código correspondente. Confira a versão em uso no [registro de publicação](PUBLICACAO-2026-12-13.md).

## Primeiro acesso

1. Escolha a conta pessoal responsável. O endereço público tarotify7@gmail.com não será promovido automaticamente.
2. Configure SMTP conforme EMAILS.md. Cadastre a conta pelo site de homologação e confirme o e-mail no mesmo navegador usado no cadastro (fluxo PKCE).
3. No Supabase correto, abra Authentication → Users. Confira endereço, UUID e confirmação. Como proprietário, no SQL Editor, execute o bloco abaixo **substituindo os dois marcadores pelo UUID e endereço conferidos**. Não envie senha ou token pelo chat.

```sql
do $$
declare
  chosen_id uuid := 'UUID_DA_CONTA_CONFIRMADA';
  chosen_email text := 'EMAIL_CONFERIDO';
begin
  if not exists (
    select 1 from auth.users
    where id=chosen_id and lower(email)=lower(chosen_email)
      and email_confirmed_at is not null and deleted_at is null
  ) then raise exception 'Conta não corresponde ou não está confirmada'; end if;
  insert into public.admin_profiles(user_id) values(chosen_id)
    on conflict do nothing;
end $$;
```

4. Confirme apenas esse UUID em admin_profiles e faça login em `/admin`. Uma conta comum deve continuar sem acesso. A função is_admin também verifica a confirmação no banco.
5. Para revogar, o proprietário remove **somente** a linha desse UUID em admin_profiles; não apaga a conta nem pedidos. Revise administradores periodicamente. Registre operador/data/motivo da atribuição; proteja as contas do Supabase, GitHub e Cloudflare com MFA disponível nesses provedores.

## Preparar serviços e contatos

Em Serviços, edite nome, descrição, preço, duração, limite de perguntas e disponibilidade. Valores dos pedidos anteriores são snapshots e não mudam. Consulte CONFIGURACAO.md para valores iniciais e propostas de duração; nenhuma proposta foi aplicada ao banco real.

Em Catálogo e redes sociais, edite categoria, posição, destaque e instruções. Para A Chave dos Caminhos, marque o destaque de tiragem exclusiva. A imagem deve existir em `public/imagens`; informe `/imagens/arquivo.png` (ou jpg/jpeg/webp). Não há upload de fotografia de catálogo nesta revisão. Uma imagem nova exige inclusão do asset e publicação autorizada. Use apenas fotografia autorizada; não há fotografia de Victor fornecida no projeto.

Configure Instagram, TikTok e e-mail. Vazio oculta a rede opcional. WhatsApp aceita DDI/DDD/número reais; para ocultar, limpe também a variável legada RECEIPT_WHATSAPP. Links UTM servem para campanhas, mas não há relatório de origem nem rastreadores ativos.

## Configurar Checkout Pro e atualizar preços

1. Termine a configuração descrita no [guia de ativação](MERCADO-PAGO.md). Abra /admin/mercadopago e mantenha novas vendas fechadas durante a preparação. Verifique os pagamentos pendentes mesmo com novas vendas fechadas.
2. Em Serviços, edite o preço e confira o valor normal e de emergência. A cobrança será criada com o valor salvo no pedido. Não é preciso obter um novo QR.
3. Se houver disponibilidade, habilite emergência no serviço. Em Emergências e Pix anterior, autorize a conta e a leitura. A autorização vale 24 horas, para um pedido, e não reserva horário.
4. Antes de abrir, teste pagamento pendente, aprovado e devolvido, a agenda e a entrega. Use o botão de abertura de vendas somente depois de conferir também o expediente.

## Preparar agenda

Em Disponibilidade, cadastre apenas horários em que Victor realmente atende. Use duas faixas para separar almoço. Revise duração por serviço, intervalo, passo entre inícios, antecedência, limite diário, horizonte e remarcações. Bloqueie feriados, férias e folgas com início/fim no fuso America/Sao_Paulo. Uma exceção abre um intervalo adicional; bloqueio continua prioritário.

Agenda oferece dia, semana, mês e próximos. Reservas manuais também exigem pagamento aprovado. A capacidade do dashboard mede minutos e inclui intervalos; não é uma promessa de número de consultas disponíveis.

## Operação diária

1. Abra Diagnóstico e pendências. Confira comprovantes, pedidos pagos sem horário, consultas próximas e entregas atrasadas.
2. Em Mercado Pago, confira eventos e alertas. Para consultar um pagamento atrasado, informe o ID fornecido pelo Mercado Pago. O sistema verifica os dados na API. Nunca libere consulta por imagem de comprovante.
3. Somente em pedidos antigos por Pix direto, confirme o crédito no Nubank e informe o identificador real para aprovar. Se o crédito não existir, rejeite o comprovante e explique o motivo ao titular.

4. Após aprovação, o cliente agenda pela conta. Link vale 48 horas, é de uso único e exige o titular autenticado. Se expirar, gere outro; o anterior deixa de funcionar.
5. Remarque pelo pedido ou conforme as regras do cliente. Horário ocupado é recusado; a tentativa falha preserva o anterior. Cancelar não devolve dinheiro automaticamente.
6. Envie fotografia e áudio privados pelo pedido (até 20 MB por arquivo). Conclua somente após enviar ambos. O cliente acessa os arquivos após conclusão e pode reproduzir o áudio. Se a assinatura temporária expirar, recarregue a página autenticada.
7. O titular faz devoluções no Mercado Pago e verifica o registro pelo webhook ou pela consulta do ID. Mesmo uma devolução parcial bloqueia a agenda e cancela reservas ativas. Confira disputas diretamente no provedor. Somente para Pix direto antigo registre devolução manual após devolução bancária real.

8. Confira relatórios e exporte CSV somente para local protegido. O export usa criação de pedidos e todos os serviços; gráficos podem usar aprovação/serviço. Valores brutos menos reembolsos não são lucro nem receita líquida de taxas.
9. Atenda suporte/privacidade após verificar identidade. Marcar atendida não apaga automaticamente dados; aplique a política de retenção definida pelo responsável.

## Recursos comerciais e e-mails

A recomendação de tiragens não diagnostica nem promete resultados. Configure destaques sem inventar avaliações ou credenciais. Avaliações ainda não têm tela de gestão: são a segunda etapa após homologação. Cupons, pontos, recompensas e indicação aguardam compatibilidade real dos pagamentos; não estão prontos para ativar.

E-mails transacionais são opcionais e separados do SMTP Auth. Deixe a fila desligada até homologar o adapter. Processar lote envia mensagens reais apenas com todas as configurações ativadas e confirmação do administrador. “Sent” significa aceito pelo adapter. “Uncertain” exige conferência externa; não há reenvio automático. “Suppressed” indica lembrete obsoleto. Consulte EMAILS.md antes de ativar.
