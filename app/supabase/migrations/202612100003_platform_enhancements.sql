-- Incremental upgrade: existing orders, services and migrations remain intact.
begin;
alter table services add column emergency_enabled boolean not null default false;
alter table payment_instructions add column emergency_payload text not null default '';
alter table payment_instructions add column qr_path text;
alter table payment_instructions add column emergency_qr_path text;
alter table payment_instructions add column active boolean not null default true;
alter table payment_instructions add column instructions text not null default '';
alter table orders add column base_amount_cents integer;
update orders set base_amount_cents=amount_cents;
alter table orders alter column base_amount_cents set not null;
alter table orders add column is_emergency boolean not null default false;
alter table orders add column qr_path text;
alter table orders add column payment_note text not null default '';
alter table orders add constraint order_price_snapshot check(amount_cents=case when is_emergency then round(base_amount_cents*1.5) else base_amount_cents end);
alter table scheduling_settings add column daily_limit integer not null default 20 check(daily_limit between 1 and 100);
alter table scheduling_settings add column emergency_lead_hours integer not null default 1 check(emergency_lead_hours between 0 and 720);
create table payment_settings(id boolean primary key default true check(id),pix_key text not null default '',active boolean not null default true,instructions text not null default '',updated_at timestamptz not null default now());
insert into payment_settings(id) values(true);
create table emergency_authorizations(id uuid primary key default gen_random_uuid(),customer_id uuid not null references customers(id),service_id uuid not null references services(id),expires_at timestamptz not null,used_order_id uuid references orders(id),authorized_by uuid not null references auth.users(id),created_at timestamptz not null default now());
create table availability_exceptions(id uuid primary key default gen_random_uuid(),starts_at timestamptz not null,ends_at timestamptz not null,active boolean not null default true,reason text not null,check(ends_at>starts_at and (starts_at at time zone 'America/Sao_Paulo')::date=(ends_at at time zone 'America/Sao_Paulo')::date));
create table payment_receipts(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),customer_id uuid not null references customers(id),path text unique not null,name text not null,mime_type text not null,size_bytes integer not null check(size_bytes between 12 and 10485760),created_at timestamptz not null default now());
create table notifications(id uuid primary key default gen_random_uuid(),customer_id uuid not null references customers(id),order_id uuid references orders(id),event text not null,message text not null,read_at timestamptz,created_at timestamptz not null default now());
create index notifications_customer_date on notifications(customer_id,created_at desc);
create table payment_events(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),status text not null,amount_cents integer not null,bank_reference text,review_note text,actor_id uuid references auth.users(id),created_at timestamptz not null default now());
create table refunds(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),amount_cents integer not null check(amount_cents>0),bank_reference text unique not null,reason text not null,actor_id uuid not null references auth.users(id),created_at timestamptz not null default now());
create table order_admin_notes(order_id uuid primary key references orders(id),body text not null default '',updated_at timestamptz not null default now(),updated_by uuid not null references auth.users(id));
do $$ declare t text;begin foreach t in array array['payment_settings','emergency_authorizations','availability_exceptions','payment_receipts','notifications','payment_events','refunds','order_admin_notes'] loop
 execute format('alter table %I enable row level security',t);execute format('revoke all on %I from anon,authenticated',t);execute format('grant select on %I to authenticated',t);
 execute format('create trigger audit after insert or update or delete on %I for each row execute function audit_row()',t);
end loop;end $$;
create policy settings_admin on payment_settings for select to authenticated using(is_admin());
create policy exceptions_admin on availability_exceptions for select to authenticated using(is_admin());
create policy grants_read on emergency_authorizations for select to authenticated using(is_admin() or customer_id=auth.uid());
create policy receipts_read on payment_receipts for select to authenticated using(is_admin() or customer_id=auth.uid());
create policy notices_read on notifications for select to authenticated using(customer_id=auth.uid());
create policy events_read on payment_events for select to authenticated using(is_admin() or exists(select 1 from orders o where o.id=order_id and o.customer_id=auth.uid()));
create policy refunds_read on refunds for select to authenticated using(is_admin() or exists(select 1 from orders o where o.id=order_id and o.customer_id=auth.uid()));
create policy notes_admin on order_admin_notes for select to authenticated using(is_admin());

create function notify_order_event() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare cid uuid; oid uuid;ev text;msg text;begin
 if tg_table_name='orders' then
  cid:=new.customer_id;oid:=new.id;
  if tg_op='INSERT' then ev:='order_created';msg:='Pedido criado. Aguarde a confirmação manual do Pix para agendar.';
  elsif new.status=old.status then return new;
  else ev:='order_'||new.status;msg:=case new.status when 'paid' then 'Pagamento aprovado. Agendamento liberado na plataforma.' when 'scheduled' then 'Consulta confirmada na plataforma.' when 'cancelled' then 'Consulta cancelada. Consulte seu pedido.' when 'completed' then 'Consulta concluída. Sua foto e áudio estão disponíveis.' else 'Pedido atualizado.' end;end if;
 elsif tg_table_name='payments' then
  oid:=new.order_id;select customer_id into cid from orders where id=oid;
  insert into payment_events(order_id,status,amount_cents,bank_reference,review_note,actor_id) values(oid,new.status,new.amount_cents,new.bank_reference,new.review_note,auth.uid());
  if new.status<>'rejected' then return new;end if;ev:='payment_rejected';msg:='Pagamento não identificado: '||left(new.review_note,500);
 elsif tg_table_name='payment_receipts' then cid:=new.customer_id;oid:=new.order_id;ev:='receipt_received';msg:='Comprovante recebido. Aguardando conferência no banco.';
 elsif tg_table_name='appointments' then
  if tg_op<>'UPDATE' or new.status<>'rescheduled' or old.status=new.status then return new;end if;
  cid:=new.customer_id;oid:=new.order_id;ev:='appointment_rescheduled';msg:='Consulta remarcada. Confira o novo horário no pedido.';
 else return new;end if;
 insert into notifications(customer_id,order_id,event,message) values(cid,oid,ev,msg);return new;
end $$;
create trigger notify_order after insert or update on orders for each row execute function notify_order_event();
create trigger notify_payment after insert or update on payments for each row execute function notify_order_event();
create trigger notify_receipt after insert on payment_receipts for each row execute function notify_order_event();
create trigger notify_appointment after update on appointments for each row execute function notify_order_event();
-- Internal notifications are an event record for future e-mail/WhatsApp adapters; no paid provider is required.
create function update_customer_profile(p_name text,p_contact text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 perform check_rate('profile',10);if length(trim(p_name)) not between 2 and 120 or length(trim(p_contact)) not between 3 and 160 then raise exception 'Dados inválidos';end if;
 update customers set name=trim(p_name),contact=trim(p_contact) where id=auth.uid();end $$;
create function read_notification(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin update notifications set read_at=now() where id=p_id and customer_id=auth.uid();end $$;
create function save_payment_settings(p_key text,p_active boolean,p_instructions text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;if length(p_key)>200 or length(p_instructions)>2000 then raise exception 'Dados inválidos';end if;
 update payment_settings set pix_key=p_key,active=p_active,instructions=p_instructions,updated_at=now();end $$;
create function configure_pix(p_service uuid,p_payload text,p_emergency text,p_beneficiary text,p_active boolean,p_enabled boolean,p_instructions text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare s services;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;select * into s from services where id=p_service for update;if not found then raise exception 'Serviço inválido';end if;
 if p_active and not validate_pix(p_payload,s.price_cents) then raise exception 'Pix normal inválido ou valor incorreto';end if;
 if p_enabled and not validate_pix(p_emergency,round(s.price_cents*1.5)::integer) then raise exception 'Pix de emergência deve ter valor normal +50%%';end if;
 if length(p_instructions)>2000 or length(p_beneficiary) not between 2 and 120 then raise exception 'Instruções inválidas';end if;
 insert into payment_instructions(service_id,pix_payload,beneficiary,emergency_payload,active,instructions) values(p_service,p_payload,p_beneficiary,p_emergency,p_active,p_instructions)
 on conflict(service_id) do update set pix_payload=excluded.pix_payload,beneficiary=excluded.beneficiary,emergency_payload=excluded.emergency_payload,active=excluded.active,instructions=excluded.instructions,
 qr_path=case when payment_instructions.pix_payload=excluded.pix_payload then payment_instructions.qr_path else null end,
 emergency_qr_path=case when payment_instructions.emergency_payload=excluded.emergency_payload then payment_instructions.emergency_qr_path else null end,updated_at=now();
 update services set emergency_enabled=p_enabled where id=p_service;end $$;
create function authorize_emergency(p_customer uuid,p_service uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 insert into emergency_authorizations(customer_id,service_id,expires_at,authorized_by) values(p_customer,p_service,now()+interval '24 hours',auth.uid());end $$;
create function save_agenda_limits(p_daily integer,p_emergency_lead integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);update scheduling_settings set daily_limit=p_daily,emergency_lead_hours=p_emergency_lead;end $$;
create function add_availability_exception(p_start timestamptz,p_end timestamptz,p_reason text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;if length(p_reason) not between 2 and 200 then raise exception 'Motivo inválido';end if;perform pg_advisory_xact_lock(707,1);insert into availability_exceptions(starts_at,ends_at,reason) values(p_start,p_end,p_reason);end $$;
create function deactivate_exception(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);update availability_exceptions set active=false where id=p_id;end $$;
create function save_order_note(p_order uuid,p_body text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;if length(p_body)>5000 then raise exception 'Texto muito longo';end if;
 insert into order_admin_notes(order_id,body,updated_by) values(p_order,p_body,auth.uid()) on conflict(order_id) do update set body=excluded.body,updated_by=auth.uid(),updated_at=now();end $$;
create function record_refund(p_order uuid,p_amount integer,p_reference text,p_reason text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare paid payments;total integer;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);perform 1 from orders where id=p_order for update;select * into paid from payments where order_id=p_order for update;
 if paid.status<>'approved' or p_amount<=0 or p_amount is null or length(trim(p_reference)) not between 8 and 150 or length(trim(p_reason)) not between 5 and 2000 then raise exception 'Reembolso inválido';end if;
 select coalesce(sum(amount_cents),0) into total from refunds where order_id=p_order;
 if total+p_amount>paid.amount_cents then raise exception 'Reembolso excede o valor recebido';end if;
 insert into refunds(order_id,amount_cents,bank_reference,reason,actor_id) values(p_order,p_amount,trim(p_reference),p_reason,auth.uid());
 if total+p_amount=paid.amount_cents then update payments set status='refunded' where order_id=p_order;update orders set status='cancelled' where id=p_order and status<>'completed';update appointments set status='cancelled' where order_id=p_order and status='scheduled';update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null;end if;
 insert into notifications(customer_id,order_id,event,message) select customer_id,id,'refund_recorded','Reembolso registrado pela administração. Consulte o pedido.' from orders where id=p_order;
end $$;
create function public.place_order_v2(p_service uuid,p_name text,p_contact text,p_questions jsonb,p_context text,p_key uuid,p_accepted boolean,p_emergency boolean default false) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare s services;pi payment_instructions;o orders;oid uuid;em emergency_authorizations;total integer;payload text;cfg payment_settings;
begin
 perform check_rate('order',8);perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select * into o from orders where idempotency_key=p_key;
 if found then if o.customer_id<>auth.uid() then raise exception 'Pedido inválido';end if;return o.id;end if;
 if p_accepted is distinct from true or length(trim(p_name)) not between 2 and 120 or length(trim(p_contact)) not between 3 and 160 or length(p_context)>6000 then raise exception 'Revise os dados e aceite os termos';end if;
 select * into s from services where id=p_service and active for share;
 if not found then raise exception 'Serviço indisponível';end if;
 if jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)<>s.question_limit or exists(select 1 from jsonb_array_elements_text(p_questions) q where length(trim(q)) not between 1 and 2000) then raise exception 'Quantidade ou conteúdo das perguntas inválido';end if;
 select * into pi from payment_instructions where service_id=s.id;
 if not found or not pi.active then raise exception 'Pix deste serviço indisponível';end if;
 select * into cfg from payment_settings;if not cfg.active then raise exception 'Pix temporariamente desativado';end if;
 if p_emergency then
  if not s.emergency_enabled then raise exception 'Emergência indisponível para este serviço';end if;
  select * into em from emergency_authorizations where customer_id=auth.uid() and service_id=s.id and used_order_id is null and expires_at>now() order by created_at for update limit 1;
  if not found then raise exception 'Confirme a disponibilidade de emergência com a Tarotify antes de pagar';end if;
 end if;
 total:=case when p_emergency then round(s.price_cents*1.5)::integer else s.price_cents end;
 payload:=case when p_emergency then pi.emergency_payload else pi.pix_payload end;
 if not validate_pix(payload,total) then raise exception 'Pix indisponível para o valor desta modalidade';end if;
 update customers set name=trim(p_name),contact=trim(p_contact) where id=auth.uid();
 insert into orders(customer_id,service_id,service_name,amount_cents,duration_minutes,name,email,contact,questions,context,pix_payload,beneficiary,idempotency_key,base_amount_cents,is_emergency,qr_path,payment_note)
 values(auth.uid(),s.id,s.name,total,s.duration_minutes,trim(p_name),(select email from customers where id=auth.uid()),trim(p_contact),p_questions,p_context,payload,pi.beneficiary,p_key,s.price_cents,coalesce(p_emergency,false),case when p_emergency then pi.emergency_qr_path else pi.qr_path end,concat_ws(E'\n',cfg.instructions,pi.instructions)) returning id into oid;
 insert into payments(order_id,amount_cents) values(oid,total);if p_emergency then update emergency_authorizations set used_order_id=oid where id=em.id;end if;return oid;
end $$;
revoke execute on function place_order(uuid,text,text,jsonb,text,uuid,boolean) from authenticated,anon,public;
create or replace function public.slot_available(p_order uuid,p_start timestamptz) returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare o orders;cfg scheduling_settings;local_start timestamp;local_end timestamp;occupied timestamptz;
begin
 select * into o from orders where id=p_order;select * into cfg from scheduling_settings;
 if o.id is null or p_start<now()+make_interval(hours=>case when o.is_emergency then cfg.emergency_lead_hours else cfg.lead_hours end) or p_start>now()+make_interval(days=>cfg.horizon_days) then return false;end if;
 local_start:=p_start at time zone 'America/Sao_Paulo';occupied:=p_start+make_interval(mins=>o.duration_minutes+cfg.buffer_minutes);local_end:=occupied at time zone 'America/Sao_Paulo';
 if local_start::date<>local_end::date or extract(second from local_start)<>0 then return false;end if;
 if (select count(*) from appointments where status in ('scheduled','completed') and order_id<>p_order and (starts_at at time zone 'America/Sao_Paulo')::date=local_start::date)>=cfg.daily_limit then return false;end if;
 if not exists(select 1 from availability a where a.active and a.weekday=extract(dow from local_start) and local_start::time>=a.starts_at and local_end::time<=a.ends_at and mod(extract(epoch from (local_start::time-a.starts_at))::integer,cfg.step_minutes*60)=0) and not exists(select 1 from availability_exceptions x where x.active and p_start>=x.starts_at and occupied<=x.ends_at and mod(extract(epoch from (p_start-x.starts_at))::integer,cfg.step_minutes*60)=0) then return false;end if;
 if exists(select 1 from blocked_dates b where tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 if exists(select 1 from appointments a where a.status='scheduled' and a.order_id<>p_order and tstzrange(a.starts_at,a.occupied_until,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 return true;
end $$;
create or replace function public.available_slots(p_order uuid,p_hash text,p_month date) returns table(starts_at timestamptz) language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;cfg scheduling_settings;d date;t timestamp;candidate timestamptz;a record;seen timestamptz[]:=array[]::timestamptz[];begin
 perform check_rate('slots',30);select * into o from orders where id=p_order;
 if o.customer_id is distinct from auth.uid() or o.status not in ('paid','scheduled') or not exists(select 1 from payments where order_id=o.id and status='approved') then raise exception 'Acesso negado ou pagamento não confirmado';end if;
 if not exists(select 1 from booking_tokens where order_id=p_order and token_hash=p_hash and used_at is null and revoked_at is null and expires_at>now()) then raise exception 'Link inválido, expirado ou já utilizado';end if;
 if p_month<date_trunc('month',now() at time zone 'America/Sao_Paulo')::date or p_month>(now() at time zone 'America/Sao_Paulo')::date+180 then raise exception 'Mês inválido';end if;
 select * into cfg from scheduling_settings;
 for d in select gs::date from generate_series(date_trunc('month',p_month::timestamp),date_trunc('month',p_month::timestamp)+interval '1 month - 1 day',interval '1 day') gs loop
  for a in select av.starts_at,av.ends_at from availability av where av.active and av.weekday=extract(dow from d) union select (ex.starts_at at time zone 'America/Sao_Paulo')::time,(ex.ends_at at time zone 'America/Sao_Paulo')::time from availability_exceptions ex where ex.active and (ex.starts_at at time zone 'America/Sao_Paulo')::date=d loop
   t:=d+a.starts_at;
   while t::date=d and t::time<a.ends_at loop
    candidate:=t at time zone 'America/Sao_Paulo';
    if not(candidate=any(seen)) and slot_available(p_order,candidate) then seen:=array_append(seen,candidate);starts_at:=candidate;return next;end if;
    t:=t+make_interval(mins=>cfg.step_minutes);
   end loop;
  end loop;
 end loop;
end $$;
create function customer_booking_link(p_order uuid,p_hash text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare o orders;cfg scheduling_settings;ap appointments;n integer;begin
 perform check_rate('link',10);perform pg_advisory_xact_lock(707,1);select * into o from orders where id=p_order for update;
 if o.customer_id is distinct from auth.uid() or o.status not in ('paid','scheduled') or not exists(select 1 from payments where order_id=p_order and status='approved') then raise exception 'Pagamento não confirmado ou acesso negado';end if;
 select * into cfg from scheduling_settings;select * into ap from appointments where order_id=p_order and status='scheduled';
 if found then select count(*) into n from appointments where order_id=p_order and status='rescheduled';if ap.starts_at<now()+make_interval(hours=>cfg.reschedule_hours) or n>=cfg.max_reschedules then raise exception 'Solicite remarcação à administração';end if;end if;
 update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null and revoked_at is null;
 insert into booking_tokens(order_id,token_hash,expires_at) values(p_order,p_hash,now()+interval '48 hours');end $$;
create function finance_overview(p_from timestamptz,p_to timestamptz) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$ declare result jsonb;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 result:=admin_metrics(p_from,p_to);
 return result||jsonb_build_object(
 'gross_cents',(select coalesce(sum(amount_cents),0) from payments where status in ('approved','refunded') and reviewed_at>=p_from and reviewed_at<p_to),
 'refund_cents',(select coalesce(sum(amount_cents),0) from refunds where created_at>=p_from and created_at<p_to),
 'today_cents',(select coalesce(sum(amount_cents),0) from payments where status in ('approved','refunded') and (reviewed_at at time zone 'America/Sao_Paulo')::date=(now() at time zone 'America/Sao_Paulo')::date),
 'month_cents',(select coalesce(sum(amount_cents),0) from payments where status in ('approved','refunded') and date_trunc('month',reviewed_at at time zone 'America/Sao_Paulo')=date_trunc('month',now() at time zone 'America/Sao_Paulo')),
 'year_cents',(select coalesce(sum(amount_cents),0) from payments where status in ('approved','refunded') and date_trunc('year',reviewed_at at time zone 'America/Sao_Paulo')=date_trunc('year',now() at time zone 'America/Sao_Paulo')),
 'average_cents',(select coalesce(round(avg(amount_cents)),0) from payments where status in ('approved','refunded') and reviewed_at>=p_from and reviewed_at<p_to),
 'approved_count',(select count(*) from payments where status in ('approved','refunded') and reviewed_at>=p_from and reviewed_at<p_to),
 'pending_count',(select count(*) from orders where status='pending'),
 'cancelled_count',(select count(*) from orders where status='cancelled'),
 'top_services',(select coalesce(jsonb_agg(x),'[]') from (select o.service_name,count(*) as count,sum(p.amount_cents) as total from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to group by o.service_name order by total desc) x),
 'daily',(select coalesce(jsonb_agg(x),'[]') from (select (reviewed_at at time zone 'America/Sao_Paulo')::date as day,sum(amount_cents) as total from payments where status in ('approved','refunded') and reviewed_at>=p_from and reviewed_at<p_to group by 1 order by 1) x));end $$;
do $$ declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname=any(array['place_order_v2','update_customer_profile','read_notification','save_payment_settings','configure_pix','authorize_emergency','save_agenda_limits','add_availability_exception','deactivate_exception','save_order_note','record_refund','customer_booking_link','finance_overview']) loop execute 'revoke all on function '||f||' from public,anon,authenticated';execute 'grant execute on function '||f||' to authenticated';end loop;end $$;
revoke all on function notify_order_event() from public,anon,authenticated;

-- Changing a price requires new emergency codes. Existing order snapshots remain unchanged.
create function reset_service_pix() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if new.price_cents<>old.price_cents then
  new.emergency_enabled:=false;
  update payment_instructions set emergency_payload='',emergency_qr_path=null where service_id=new.id;
 end if;return new;end $$;
create trigger service_price_pix before update of price_cents on services for each row execute function reset_service_pix();
create function reset_pix_image() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if new.pix_payload<>old.pix_payload then new.qr_path:=null;end if;
 if new.emergency_payload<>old.emergency_payload then new.emergency_qr_path:=null;end if;return new;end $$;
create trigger pix_image_refresh before update on payment_instructions for each row execute function reset_pix_image();
revoke all on function reset_service_pix(),reset_pix_image() from public,anon,authenticated;
-- Carry forward the latest known payment review for existing orders.
insert into payment_events(order_id,status,amount_cents,bank_reference,review_note,actor_id,created_at)
select order_id,status,amount_cents,bank_reference,review_note,reviewed_by,coalesce(reviewed_at,created_at) from payments;

commit;
