# Manual do administrador — revisão de 12/12/2026

Estas telas novas exigem publicação autorizada e migrations 006/007. A versão hospedada anterior não contém esta revisão. Comece em Diagnóstico e pendências; uma indicação “configurado” não substitui o teste real.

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
      and email_confirmed_at is not null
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

## Configurar Pix e atualizar preços

1. Em Configuração Pix, habilite as instruções globais somente quando prontas.
2. No Nubank, obtenha um Copia e Cola estático de valor fixo para cada preço normal. Cole o código completo, confira favorecido e ative o serviço.
3. Envie a imagem original em PNG/JPG, até 5 MB e 1 milhão de pixels. A aplicação compara o QR decodificado ao texto salvo. Código errado ou preço alterado durante o envio impedem a associação. A imagem é privada; o QR gerado a partir do payload continua disponível no pedido.
4. Abra no app bancário sem concluir uma transferência e confira valor e destinatário. CRC e igualdade do QR não provam titularidade da conta.
5. Para emergência, obtenha outro código com +50% exatos. Habilite a modalidade, confirme a disponibilidade e autorize a conta/serviço. A autorização vale 24 horas, um pedido, e não reserva horário.
6. Ao mudar preço, revise imediatamente os Pix fixos. O código incompatível bloqueia contratação; a emergência precisa de nova configuração. Não use cupons para reduzir preço sem uma cobrança compatível.

Diagnóstico mostra códigos ausentes/inválidos e imagens originais não enviadas. “Imagem cadastrada” não garante que um arquivo antigo já tenha passado na nova validação; ele é conferido antes do acesso do cliente.

## Preparar agenda

Em Disponibilidade, cadastre apenas horários em que Victor realmente atende. Use duas faixas para separar almoço. Revise duração por serviço, intervalo, passo entre inícios, antecedência, limite diário, horizonte e remarcações. Bloqueie feriados, férias e folgas com início/fim no fuso America/Sao_Paulo. Uma exceção abre um intervalo adicional; bloqueio continua prioritário.

Agenda oferece dia, semana, mês e próximos. Reservas manuais também exigem pagamento aprovado. A capacidade do dashboard mede minutos e inclui intervalos; não é uma promessa de número de consultas disponíveis.

## Operação diária

1. Abra Diagnóstico e pendências. Confira comprovantes, pedidos pagos sem horário, consultas próximas e entregas atrasadas.
2. Em Pedidos/Pagamentos, abra o comprovante e **confira o recebimento no Nubank**. Aprovar exige identificador real da transferência. Não aprove pelo documento ou mensagem do cliente.
3. Se não houver confirmação, rejeite com justificativa clara. O cliente vê o motivo e pode comprovar novamente; o envio não muda o pagamento para aprovado.
4. Após aprovação, o cliente agenda pela conta. Link vale 48 horas, é de uso único e exige o titular autenticado. Se expirar, gere outro; o anterior deixa de funcionar.
5. Remarque pelo pedido ou conforme as regras do cliente. Horário ocupado é recusado; a tentativa falha preserva o anterior. Cancelar não devolve dinheiro automaticamente.
6. Envie fotografia e áudio privados pelo pedido (até 20 MB por arquivo). Conclua somente após enviar ambos. O cliente acessa os arquivos após conclusão e pode reproduzir o áudio. Se a assinatura temporária expirar, recarregue a página autenticada.
7. Para reembolso, primeiro efetue a devolução real no banco. Depois registre valor, identificador e motivo no pedido. Integral cancela reserva ativa e impede novo agendamento. Nunca registre devolução não realizada.
8. Confira relatórios e exporte CSV somente para local protegido. O export usa criação de pedidos e todos os serviços; gráficos podem usar aprovação/serviço. Valores brutos menos reembolsos não são lucro nem receita líquida de taxas.
9. Atenda suporte/privacidade após verificar identidade. Marcar atendida não apaga automaticamente dados; aplique a política de retenção definida pelo responsável.

## Recursos comerciais e e-mails

A recomendação de tiragens não diagnostica nem promete resultados. Configure destaques sem inventar avaliações ou credenciais. Avaliações ainda não têm tela de gestão: são a segunda etapa após homologação. Cupons, pontos, recompensas e indicação aguardam compatibilidade real dos pagamentos; não estão prontos para ativar.

E-mails transacionais são opcionais e separados do SMTP Auth. Deixe a fila desligada até homologar o adapter. Processar lote envia mensagens reais apenas com todas as configurações ativadas e confirmação do administrador. “Sent” significa aceito pelo adapter. “Uncertain” exige conferência externa; não há reenvio automático. “Suppressed” indica lembrete obsoleto. Consulte EMAILS.md antes de ativar.
