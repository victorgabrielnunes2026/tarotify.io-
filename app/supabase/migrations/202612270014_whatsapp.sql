-- Vendas combinadas pelo WhatsApp. Preserva pedidos e conciliações anteriores.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=public,pg_temp;

update services s set price_cents=v.price
from (values
  ('uma-pergunta',3490),
  ('a-chave-dos-caminhos',8500),
  ('entre-dois-caminhos',5500),
  ('quebra-de-ciclos',9800),
  ('espelho-da-alma',13500),
  ('templo-de-afrodite',7000),
  ('mandala-mensal',14000),
  ('consulta-completa',25000),
  ('mandala-anual',28000)
) as v(slug,price) where s.slug=v.slug;
update services set active=false where slug in ('duas-perguntas','tres-perguntas');

alter table orders drop constraint orders_payment_provider_check,
 add constraint orders_payment_provider_check check(payment_provider in ('manual_pix','mercadopago','whatsapp'));
alter table payments drop constraint payments_payment_provider_check,
 add constraint payments_payment_provider_check check(payment_provider in ('manual_pix','mercadopago','whatsapp')),
 drop constraint payment_confirmation_evidence,
 add constraint payment_confirmation_evidence check(status not in ('approved','refunded') or
 (reviewed_at is not null and bank_reference is not null and
 ((payment_provider in ('manual_pix','whatsapp') and reviewed_by is not null)
   or (payment_provider='mercadopago' and provider_payment_id is not null))));

-- Bloquear novas preferências. A conciliação dos eventos anteriores continua disponível.
revoke execute on function claim_mp_checkout(uuid,uuid,uuid,text,boolean),save_mp_checkout(uuid,uuid,text,text)
 from public,anon,authenticated,service_role;

-- Mantém o carrinho transacional, os limites, o cálculo no banco e as regras de emergência.
alter function place_delivery_checkout(jsonb,text,text,uuid,boolean,boolean) rename to place_whatsapp_checkout;
create or replace function public.place_order_checkout(p_service uuid,p_name text,p_contact text,p_questions jsonb,p_context text,p_key uuid,p_accepted boolean,p_emergency boolean default false) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare s services;o orders;oid uuid;em emergency_authorizations;total integer;begin
 if not checkout_open() or not exists(select 1 from site_settings where id and whatsapp ~ '^[0-9]{10,15}$') then raise exception 'Contratações temporariamente indisponíveis';end if;
 perform check_rate('order',8);perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Confirme seu e-mail';end if;
 select * into o from orders where idempotency_key=p_key;
 if found then if o.customer_id<>auth.uid() or o.payment_provider<>'whatsapp' then raise exception 'Pedido inválido';end if;return o.id;end if;
 if p_accepted is distinct from true or p_name is null or length(trim(p_name)) not between 2 and 120 or p_contact is null or length(trim(p_contact)) not between 3 and 160 or p_context is null or length(p_context)>6000 or p_emergency is null or p_key is null then raise exception 'Revise os dados e aceite os termos';end if;
 select * into s from services where id=p_service and active for share;
 if not found then raise exception 'Serviço indisponível';end if;
 if p_questions is null or jsonb_typeof(p_questions) is distinct from 'array' then raise exception 'Perguntas inválidas';end if;
 if jsonb_array_length(p_questions)<>s.question_limit or exists(select 1 from jsonb_array_elements(p_questions) q where jsonb_typeof(q)<>'string' or length(trim(q#>>'{}')) not between 1 and 2000) then raise exception 'Quantidade ou conteúdo das perguntas inválido';end if;
 if p_emergency then
  if not s.emergency_enabled then raise exception 'Emergência indisponível';end if;
  select * into em from emergency_authorizations where customer_id=auth.uid() and service_id=s.id and used_order_id is null and expires_at>now() order by created_at for update limit 1;
  if not found then raise exception 'Confirme a disponibilidade de emergência com a Tarotify antes de pagar';end if;
 end if;
 total:=case when p_emergency then round(s.price_cents*1.5)::integer else s.price_cents end;
 update customers set name=trim(p_name),contact=trim(p_contact) where id=auth.uid();
 insert into orders(customer_id,service_id,service_name,amount_cents,duration_minutes,name,email,contact,questions,context,pix_payload,beneficiary,idempotency_key,base_amount_cents,is_emergency,payment_provider)
 values(auth.uid(),s.id,s.name,total,s.duration_minutes,trim(p_name),(select email from customers where id=auth.uid()),trim(p_contact),p_questions,p_context,'','WhatsApp',p_key,s.price_cents,p_emergency,'whatsapp') returning id into oid;
 insert into payments(order_id,amount_cents,payment_provider) values(oid,total,'whatsapp');
 if p_emergency then update emergency_authorizations set used_order_id=oid where id=em.id;end if;return oid;
end $$;

revoke all on function place_order_checkout(uuid,text,text,jsonb,text,uuid,boolean,boolean) from public,anon,authenticated;
revoke all on function place_whatsapp_checkout(jsonb,text,text,uuid,boolean,boolean) from public,anon;
grant execute on function place_whatsapp_checkout(jsonb,text,text,uuid,boolean,boolean) to authenticated;

-- Uma decisão para o carrinho. A referência bancária real fica no pedido principal.
-- Cada parcela interna recebe uma referência derivada, reservada e única.
create or replace function public.review_payment(p_order uuid,p_approve boolean,p_reference text,p_note text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare root uuid; o orders; ref text:=trim(p_reference); n integer:=0;
begin
 if not is_admin() or auth.uid() is null then raise exception 'Acesso restrito';end if;
 if p_approve is null then raise exception 'Informe a decisão';end if;
 if p_approve and (coalesce(length(ref),0) not between 8 and 150 or ref ~* '^(mp:|wa-item:)') then
  raise exception 'Informe o identificador real da transação conferida no banco';end if;
 if not p_approve and coalesce(length(trim(p_note)),0)<5 then raise exception 'Informe o motivo da rejeição';end if;
 select coalesce(cart_id,id) into root from orders where id=p_order and payment_provider in ('whatsapp','manual_pix');
 if root is null then raise exception 'Pedido fora da conferência manual';end if;
 for o in select * from orders where id=root or cart_id=root order by number for update loop
  if o.status<>'pending' or o.payment_provider not in ('whatsapp','manual_pix') then
    raise exception 'Compra alterada ou já processada. Confira os pedidos.';end if;
  update payments set
    status=case when p_approve then 'approved' else 'rejected' end,
    bank_reference=case when not p_approve then null when o.id=root then ref else 'wa-item:'||o.number||':'||ref end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(p_note,2000)
    where order_id=o.id and payment_provider=o.payment_provider and amount_cents=o.amount_cents and status in ('pending','rejected');
  if not found then raise exception 'Pagamento indisponível';end if;
  if p_approve then update orders set status='paid' where id=o.id;end if;
  n:=n+1;
 end loop;
 if n=0 then raise exception 'Pedido não encontrado';end if;
end $$;
revoke all on function review_payment(uuid,boolean,text,text) from public,anon;
grant execute on function review_payment(uuid,boolean,text,text) to authenticated;

-- Apenas recebimentos conferidos entram no faturamento. Sem taxa de checkout nos pedidos diretos.
create or replace function public.financial_export(p_from date,p_to date,p_service uuid,p_method text,p_status text)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_from is null or p_to is null or p_from>p_to or p_from<'1901-01-01' or p_to>'9999-12-31' or p_to-p_from>3660 then raise exception 'Período inválido';end if;
 with base as (
 select o.number,root.number as basket,o.service_id,o.service_name,o.status as order_state,
   (o.created_at at time zone 'America/Sao_Paulo')::date as created,
   case when o.payment_provider='whatsapp' and p.payment_provider='whatsapp' and p.status in ('approved','refunded')
     and p.reviewed_by is not null and p.bank_reference is not null then (p.reviewed_at at time zone 'America/Sao_Paulo')::date
   when p.status in ('approved','refunded') and p.provider_status in ('approved','refunded')
    and split_part(p.provider_payment_id,':',1)=rp.provider_payment_id and c.live_mode
    then (coalesce(d.approved_at,p.reviewed_at) at time zone 'America/Sao_Paulo')::date end as paid,
   p.status as payment_state,p.provider_status,case when o.payment_provider='whatsapp' then 'whatsapp' else coalesce(d.method,'unknown') end as method,
   o.amount_cents as due,case when o.payment_provider='whatsapp' then 0 else d.fees end as fees,
   coalesce((select sum(r.amount_cents) from refunds r where r.order_id=o.id),0)::int as returned,
   sum(o.amount_cents) over (partition by root.id order by o.number) as running,
   sum(o.amount_cents) over (partition by root.id) as total
 from orders o join orders root on root.id=coalesce(o.cart_id,o.id)
 join payments p on p.order_id=o.id join payments rp on rp.order_id=root.id
 left join mp_checkouts c on c.order_id=root.id
 left join mp_financial_details d on d.order_id=root.id and d.payment_id=rp.provider_payment_id and d.updated_at=rp.provider_updated_at
 where o.payment_provider='whatsapp' or (o.payment_provider='mercadopago' and c.live_mode is distinct from false)
 ), lines as (
 select *,case when paid is not null then due else 0 end as received,
  case when paid is null then 0 else
    round(fees::numeric*running/total)-round(fees::numeric*(running-due)/total) end as fee,
  case when provider_status in ('in_mediation','charged_back') then 'dispute'
   when paid is not null and returned>=due then 'refunded'
   when paid is not null and returned>0 then 'partial'
   when paid is not null then 'paid'
   when order_state='cancelled' or provider_status='cancelled' then 'cancelled'
   when payment_state='rejected' then 'rejected' else 'pending' end as state
 from base
 ), selected as (
 select number::text as id,basket::text as basket,created,paid,service_name as service,method,state,due,received,fee,
  case when paid is null then 0 else returned end as refund
 from lines where coalesce(paid,created) between p_from and p_to
  and (p_service is null or service_id=p_service)
  and (p_method is null or method=p_method)
  and (p_status is null or state=p_status)
 order by coalesce(paid,created), number limit 10001
 )
 select coalesce(jsonb_agg(to_jsonb(s) order by coalesce(paid,created),id::bigint),'[]'::jsonb) into result from selected s;
 if jsonb_array_length(result)>10000 then raise exception 'Mais de 10.000 leituras. Divida o período.';end if;
 return result;
end $$;
revoke all on function financial_export(date,date,uuid,text,text) from public,anon,authenticated;
grant execute on function financial_export(date,date,uuid,text,text) to authenticated;
commit;
