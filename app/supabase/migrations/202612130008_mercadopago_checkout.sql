-- Checkout Pro. Additive migration; no real credentials and no automatic activation.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';
alter table payment_settings add column checkout_enabled boolean not null default false;
create function checkout_open() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select checkout_enabled from payment_settings where id),false)
$$;
create function configure_checkout(p_enabled boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 update payment_settings set checkout_enabled=p_enabled where id;
end $$;
create function set_checkout_emergency(p_service uuid,p_enabled boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 update services set emergency_enabled=p_enabled where id=p_service;
 if not found then raise exception 'Serviço indisponível';end if;
end $$;
revoke all on function checkout_open(),configure_checkout(boolean),set_checkout_emergency(uuid,boolean) from public,anon,authenticated;
grant execute on function checkout_open(),configure_checkout(boolean),set_checkout_emergency(uuid,boolean) to authenticated;
alter table orders add column payment_provider text not null default 'manual_pix' check(payment_provider in ('manual_pix','mercadopago'));
alter table payments add column payment_provider text not null default 'manual_pix' check(payment_provider in ('manual_pix','mercadopago'));
alter table payments add column provider_payment_id text unique;
alter table payments add column provider_status text;
alter table payments add column provider_updated_at timestamptz;
-- Replace only the historical approval-evidence check, retaining amount/status checks.
do $$ declare c record; begin
 for c in select conname from pg_constraint where conrelid='public.payments'::regclass and contype='c' and pg_get_constraintdef(oid) like '%reviewed_by%' loop
 execute format('alter table public.payments drop constraint %I',c.conname);end loop;
end $$;
alter table payments add constraint payment_confirmation_evidence check(status not in ('approved','refunded') or
 (reviewed_at is not null and bank_reference is not null and ((payment_provider='manual_pix' and reviewed_by is not null) or (payment_provider='mercadopago' and provider_payment_id is not null))));
alter table refunds alter column actor_id drop not null;
alter table refunds add constraint refund_evidence check(actor_id is not null or bank_reference like 'mp:%:refund:%');
create table mp_checkouts(
 order_id uuid primary key references orders(id),claim_id uuid not null,collector_id text not null check(collector_id ~ '^[0-9]{1,30}$'),live_mode boolean not null,
 preference_id text unique,checkout_url text,created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '24 hours',
 check((preference_id is null)=(checkout_url is null)));
create table mp_payment_events(
 id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),payment_id text not null,status text not null,
 amount_cents integer not null,refunded_cents integer not null,provider_updated_at timestamptz not null,outcome text not null default 'received',
 created_at timestamptz not null default now(),unique(payment_id,provider_updated_at));
alter table mp_checkouts enable row level security;alter table mp_payment_events enable row level security;
revoke all on mp_checkouts,mp_payment_events from public,anon,authenticated;
grant select on mp_checkouts,mp_payment_events to authenticated;
-- Recovery needs only the identifiers, charge details and expiration, even on
-- projects without automatic table grants to the API roles.
grant select(order_id,claim_id,collector_id,live_mode,preference_id,expires_at) on mp_checkouts to service_role;
grant select(id,status,amount_cents,service_id) on orders to service_role;
create policy mp_checkouts_admin on mp_checkouts for select to authenticated using(is_admin());
create policy mp_events_admin on mp_payment_events for select to authenticated using(is_admin());
create trigger audit after insert or update on mp_checkouts for each row execute function audit_row();
create trigger audit after insert or update on mp_payment_events for each row execute function audit_row();

create function guard_mp_payment() returns trigger language plpgsql set search_path=public,pg_temp as $$ begin
 if new.payment_provider='manual_pix' and new.bank_reference like 'mp:%' then raise exception 'Referência reservada ao Mercado Pago';end if;
 if (new.payment_provider='mercadopago' or old.payment_provider='mercadopago') and auth.role() is distinct from 'service_role' then raise exception 'Pagamento Mercado Pago exige confirmação verificada';end if;return new;
end $$;
create trigger guard_mp_payment before update on payments for each row execute function guard_mp_payment();
create function guard_mp_refund() returns trigger language plpgsql set search_path=public,pg_temp as $$ begin
 if new.bank_reference like 'mp:%' and auth.role() is distinct from 'service_role' then raise exception 'Referência reservada ao Mercado Pago';end if;
 if exists(select 1 from orders where id=new.order_id and payment_provider='mercadopago') and auth.role() is distinct from 'service_role' then raise exception 'Faça a devolução no Mercado Pago e aguarde a conciliação';end if;return new;
end $$;
create trigger guard_mp_refund before insert on refunds for each row execute function guard_mp_refund();

create function place_order_checkout(p_service uuid,p_name text,p_contact text,p_questions jsonb,p_context text,p_key uuid,p_accepted boolean,p_emergency boolean default false) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare s services;o orders;oid uuid;em emergency_authorizations;total integer;begin
 if not checkout_open() then raise exception 'Contratações temporariamente indisponíveis';end if;
 perform check_rate('order',8);perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Confirme seu e-mail';end if;
 select * into o from orders where idempotency_key=p_key;
 if found then if o.customer_id<>auth.uid() or o.payment_provider<>'mercadopago' then raise exception 'Pedido inválido';end if;return o.id;end if;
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
 values(auth.uid(),s.id,s.name,total,s.duration_minutes,trim(p_name),(select email from customers where id=auth.uid()),trim(p_contact),p_questions,p_context,'','Mercado Pago',p_key,s.price_cents,p_emergency,'mercadopago') returning id into oid;
 insert into payments(order_id,amount_cents,payment_provider) values(oid,total,'mercadopago');
 if p_emergency then update emergency_authorizations set used_order_id=oid where id=em.id;end if;return oid;
end $$;
-- New sales use Checkout Pro; existing manual orders remain reviewable.
revoke execute on function place_order_v2(uuid,text,text,jsonb,text,uuid,boolean,boolean) from public,anon,authenticated;
create function check_checkout_rate() returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin perform check_rate('checkout',6);end $$;

create function claim_mp_checkout(p_order uuid,p_customer uuid,p_claim uuid,p_collector text,p_live boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;c mp_checkouts;begin
 if auth.role() is distinct from 'service_role' then raise exception 'Acesso restrito';end if;
 select * into o from orders where id=p_order for update;
 if o.id is null or o.customer_id is distinct from p_customer or o.payment_provider<>'mercadopago' or o.status<>'pending' then raise exception 'Pedido indisponível';end if;
 if not exists(select 1 from auth.users where id=p_customer and email_confirmed_at is not null) then raise exception 'Confirme seu e-mail';end if;
 if not checkout_open() then raise exception 'Contratações temporariamente indisponíveis';end if;
 select * into c from mp_checkouts where order_id=p_order;
 if found then
  if c.collector_id is distinct from p_collector or c.live_mode is distinct from p_live or c.checkout_url is null or c.expires_at<=now() then raise exception 'Checkout em conferência ou expirado. Contate a Tarotify';end if;
  return jsonb_build_object('checkout_url',c.checkout_url);
 end if;
 insert into mp_checkouts(order_id,claim_id,collector_id,live_mode) values(p_order,p_claim,p_collector,p_live);
 return jsonb_build_object('service_id',o.service_id,'service_name',o.service_name,'amount_cents',o.amount_cents);
end $$;
create function save_mp_checkout(p_order uuid,p_claim uuid,p_preference text,p_url text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if auth.role() is distinct from 'service_role' then raise exception 'Acesso restrito';end if;
 if p_preference is null or length(p_preference) not between 2 and 200 or p_url is null or length(p_url)>2048 or p_url!~'^https://(www|sandbox)\.mercadopago\.com(\.br)?/' then raise exception 'Checkout inválido';end if;
 update mp_checkouts set preference_id=p_preference,checkout_url=p_url where order_id=p_order and claim_id=p_claim and preference_id is null;
 if not found then raise exception 'Checkout já finalizado ou inválido';end if;
end $$;

create function apply_mp_payment(p_order uuid,p_payment text,p_collector text,p_live boolean,p_amount integer,p_refunded integer,p_status text,p_updated timestamptz) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;p payments;c mp_checkouts;eid uuid;returned integer;begin
 if auth.role() is distinct from 'service_role' then raise exception 'Acesso restrito';end if;
 -- Same lock order as booking/cancellation; payment reversal cannot race a reservation.
 perform pg_advisory_xact_lock(707,1);select * into o from orders where id=p_order for update;
 select * into c from mp_checkouts where order_id=p_order;
 if o.id is null or c.order_id is null or c.preference_id is null or o.payment_provider<>'mercadopago' or p_amount is distinct from o.amount_cents or p_collector is distinct from c.collector_id or p_live is distinct from c.live_mode or p_refunded is null or p_refunded<0 or p_refunded>p_amount or p_payment is null or p_payment!~'^[0-9]{1,30}$' or p_updated is null or p_status is null or p_status not in ('pending','in_process','authorized','approved','rejected','cancelled','refunded','charged_back','in_mediation') then raise exception 'Pagamento incompatível';end if;
 if exists(select 1 from mp_payment_events where payment_id=p_payment and order_id<>p_order) then raise exception 'Pagamento já associado a outro pedido';end if;
 if exists(select 1 from mp_payment_events where payment_id=p_payment and provider_updated_at>=p_updated) then return;end if;
 insert into mp_payment_events(order_id,payment_id,status,amount_cents,refunded_cents,provider_updated_at) values(p_order,p_payment,p_status,p_amount,p_refunded,p_updated) returning id into eid;
 select * into p from payments where order_id=p_order for update;
 if p.provider_payment_id is not null and p.provider_payment_id<>p_payment then
  update mp_payment_events set outcome='additional_payment_requires_review' where id=eid;return;
 end if;
 select coalesce(sum(amount_cents),0) into returned from refunds where order_id=p_order;
 if p_refunded<returned or (p.provider_status in ('refunded','charged_back') and p_status not in ('refunded','charged_back')) then update mp_payment_events set outcome='terminal_state_preserved' where id=eid;return;end if;
 update payments set provider_status=p_status,provider_updated_at=p_updated where order_id=p_order;
 if p_status='approved' and p_refunded=0 and p.status<>'approved' then
  update payments set status='approved',provider_payment_id=p_payment,bank_reference='mp:'||p_payment,reviewed_at=now(),reviewed_by=null,review_note='Confirmação verificada pela API do Mercado Pago' where order_id=p_order;
  -- A late approval never reopens an administratively cancelled/completed order.
  update orders set status='paid' where id=p_order and status='pending';
  if o.status='cancelled' then update mp_payment_events set outcome='paid_cancelled_order_requires_review' where id=eid;end if;
 elsif p_status in ('refunded','charged_back','in_mediation') or p_refunded>0 then
  update payments set status=case when p_status='refunded' or p_refunded>0 then 'refunded' else 'rejected' end,provider_payment_id=p_payment,bank_reference='mp:'||p_payment,reviewed_at=coalesce(reviewed_at,now()),reviewed_by=null,review_note='Mercado Pago: '||p_status||'. Confira a conciliação.' where order_id=p_order;
  select coalesce(sum(amount_cents),0) into returned from refunds where order_id=p_order;
  if p_refunded>returned then insert into refunds(order_id,amount_cents,bank_reference,reason,actor_id) values(p_order,p_refunded-returned,'mp:'||p_payment||':refund:'||p_refunded,'Devolução verificada pela API do Mercado Pago',null);end if;
  update orders set status='cancelled' where id=p_order and status<>'completed';
  update appointments set status='cancelled' where order_id=p_order and status='scheduled';
  update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null and revoked_at is null;
 elsif p_status in ('rejected','cancelled') and p.status<>'approved' then
  update payments set status='rejected',review_note='Mercado Pago: '||p_status where order_id=p_order;
 end if;
 update mp_payment_events set outcome='applied' where id=eid and outcome='received';
end $$;
revoke all on function guard_mp_payment(),guard_mp_refund(),place_order_checkout(uuid,text,text,jsonb,text,uuid,boolean,boolean),check_checkout_rate(),claim_mp_checkout(uuid,uuid,uuid,text,boolean),save_mp_checkout(uuid,uuid,text,text),apply_mp_payment(uuid,text,text,boolean,integer,integer,text,timestamptz) from public,anon,authenticated;
grant execute on function place_order_checkout(uuid,text,text,jsonb,text,uuid,boolean,boolean),check_checkout_rate() to authenticated;
grant execute on function claim_mp_checkout(uuid,uuid,uuid,text,boolean),save_mp_checkout(uuid,uuid,text,text),apply_mp_payment(uuid,text,text,boolean,integer,integer,text,timestamptz) to service_role;
create or replace function notify_order_event() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare cid uuid; oid uuid;ev text;msg text;begin
 if tg_table_name='orders' then
  cid:=new.customer_id;oid:=new.id;
  if tg_op='INSERT' then ev:='order_created';msg:='Pedido criado. Aguarde a confirmação do pagamento para agendar.';
  elsif new.status=old.status then return new;
  else ev:='order_'||new.status;msg:=case new.status when 'paid' then 'Pagamento aprovado. Agendamento liberado na plataforma.' when 'scheduled' then 'Consulta confirmada na plataforma.' when 'cancelled' then 'Consulta cancelada. Consulte seu pedido.' when 'completed' then 'Consulta concluída. Sua foto e áudio estão disponíveis.' else 'Pedido atualizado.' end;end if;
 elsif tg_table_name='payments' then
  oid:=new.order_id;select customer_id into cid from orders where id=oid;
  insert into payment_events(order_id,status,amount_cents,bank_reference,review_note,actor_id) values(oid,new.status,new.amount_cents,new.bank_reference,new.review_note,auth.uid());
  if new.status<>'rejected' or (tg_op='UPDATE' and old.status=new.status and old.review_note=new.review_note) then return new;end if;ev:='payment_rejected';msg:='Pagamento não identificado: '||left(new.review_note,500);
 elsif tg_table_name='payment_receipts' then cid:=new.customer_id;oid:=new.order_id;ev:='receipt_received';msg:='Comprovante recebido. Aguardando conferência no banco.';
 elsif tg_table_name='appointments' then
  if tg_op<>'UPDATE' or new.status<>'rescheduled' or old.status=new.status then return new;end if;
  cid:=new.customer_id;oid:=new.order_id;ev:='appointment_rescheduled';msg:='Consulta remarcada. Confira o novo horário no pedido.';
 else return new;end if;
 insert into notifications(customer_id,order_id,event,message) values(cid,oid,ev,msg);return new;
end $$;

commit;
