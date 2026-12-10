-- Tarotify: single-practitioner scheduling. Run on a NEW Supabase project.
begin;
create table public.admin_profiles(user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
create function public.is_admin() returns boolean language sql stable security definer set search_path=public,pg_temp as $$ select exists(select 1 from admin_profiles where user_id=auth.uid()) $$;
create table public.customers(id uuid primary key references auth.users(id) on delete cascade,name text not null default '',email text not null,contact text not null default '',created_at timestamptz not null default now());
create function public.create_customer() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ begin insert into customers(id,email) values(new.id,coalesce(new.email,''));return new;end $$;
create trigger tarotify_customer after insert on auth.users for each row execute function public.create_customer();
create table public.services(id uuid primary key default gen_random_uuid(),slug text unique not null check(slug ~ '^[a-z0-9-]+$'),name text not null check(length(name) between 2 and 100),description text not null check(length(description) between 10 and 3000),price_cents integer not null check(price_cents between 100 and 1000000),duration_minutes integer not null check(duration_minutes between 5 and 480),question_limit integer not null default 0 check(question_limit between 0 and 20),active boolean not null default true,created_at timestamptz not null default now());
create table public.payment_instructions(service_id uuid primary key references services(id),pix_payload text not null,beneficiary text not null check(length(beneficiary) between 2 and 120),updated_at timestamptz not null default now());
create table public.scheduling_settings(id boolean primary key default true check(id),buffer_minutes integer not null default 10 check(buffer_minutes between 0 and 120),step_minutes integer not null default 15 check(step_minutes between 5 and 60),lead_hours integer not null default 24 check(lead_hours between 1 and 720),horizon_days integer not null default 60 check(horizon_days between 1 and 180),reschedule_hours integer not null default 24 check(reschedule_hours between 1 and 720),max_reschedules integer not null default 2 check(max_reschedules between 0 and 20));
insert into scheduling_settings(id) values(true);
create table public.orders(id uuid primary key default gen_random_uuid(),number bigint generated always as identity unique,customer_id uuid not null references customers(id),service_id uuid not null references services(id),service_name text not null,amount_cents integer not null check(amount_cents>0),duration_minutes integer not null check(duration_minutes>0),name text not null,email text not null,contact text not null,questions jsonb not null default '[]',context text not null default '',pix_payload text not null,beneficiary text not null,status text not null default 'pending' check(status in ('pending','paid','scheduled','completed','cancelled')),idempotency_key uuid unique not null,terms_accepted_at timestamptz not null default now(),receipt_notified_at timestamptz,created_at timestamptz not null default now());
create index orders_customer_date on orders(customer_id,created_at desc);
create table public.payments(id uuid primary key default gen_random_uuid(),order_id uuid unique not null references orders(id),amount_cents integer not null check(amount_cents>0),status text not null default 'pending' check(status in ('pending','approved','rejected','refunded')),bank_reference text unique,reviewed_by uuid references auth.users(id),reviewed_at timestamptz,review_note text not null default '',created_at timestamptz not null default now(),check(status not in ('approved','refunded') or (reviewed_by is not null and bank_reference is not null and reviewed_at is not null)));
create table public.availability(id uuid primary key default gen_random_uuid(),weekday integer not null check(weekday between 0 and 6),starts_at time not null,ends_at time not null,active boolean not null default true,created_at timestamptz not null default now(),check(ends_at>starts_at),unique(weekday,starts_at,ends_at));
create table public.blocked_dates(id uuid primary key default gen_random_uuid(),starts_at timestamptz not null,ends_at timestamptz not null,reason text not null check(length(reason) between 2 and 200),created_at timestamptz not null default now(),check(ends_at>starts_at));
create index blocked_range on blocked_dates using gist(tstzrange(starts_at,ends_at,'[)'));
create table public.appointments(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),customer_id uuid not null references customers(id),starts_at timestamptz not null,ends_at timestamptz not null,occupied_until timestamptz not null,status text not null default 'scheduled' check(status in ('scheduled','completed','cancelled','rescheduled')),created_at timestamptz not null default now(),check(ends_at>starts_at and occupied_until>=ends_at),exclude using gist(tstzrange(starts_at,occupied_until,'[)') with &&) where(status='scheduled'));
create unique index one_scheduled_appointment on appointments(order_id) where status='scheduled';
create index appointments_customer on appointments(customer_id);
create table public.booking_tokens(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),token_hash text unique not null check(token_hash ~ '^[a-f0-9]{64}$'),expires_at timestamptz not null,used_at timestamptz,revoked_at timestamptz,created_at timestamptz not null default now());
create index booking_tokens_order on booking_tokens(order_id);
create table public.audit_logs(id uuid primary key default gen_random_uuid(),actor_id uuid references auth.users(id),action text not null,entity_id text not null,created_at timestamptz not null default now());
create table public.consultation_files(id uuid primary key default gen_random_uuid(),order_id uuid not null references orders(id),path text unique not null,kind text not null check(kind in ('audio','photo')),name text not null,mime_type text not null,size_bytes integer not null check(size_bytes between 1 and 20971520),created_at timestamptz not null default now());
create table public.privacy_requests(id uuid primary key default gen_random_uuid(),customer_id uuid not null references customers(id),kind text not null check(kind in ('access','correction','deletion','support')),message text not null check(length(message) between 5 and 2000),status text not null default 'open' check(status in ('open','resolved')),created_at timestamptz not null default now());
create table public.rate_limits(user_id uuid not null,action text not null,window_start timestamptz not null default now(),hits integer not null default 1,primary key(user_id,action));

-- Deny all direct writes, including administrative writes. Mutations go through checked RPCs.
do $$ declare t text;begin foreach t in array array['admin_profiles','customers','services','payment_instructions','scheduling_settings','orders','payments','availability','blocked_dates','appointments','booking_tokens','audit_logs','consultation_files','privacy_requests','rate_limits'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
end loop;end $$;
grant select on public.services to anon;
create policy services_read on services for select using(active or is_admin());
create policy admins_read on admin_profiles for select to authenticated using(user_id=auth.uid());
create policy customers_read on customers for select to authenticated using(id=auth.uid() or is_admin());
create policy orders_read on orders for select to authenticated using(customer_id=auth.uid() or is_admin());
create policy payments_read on payments for select to authenticated using(is_admin() or exists(select 1 from orders where id=order_id and customer_id=auth.uid()));
create policy appointments_read on appointments for select to authenticated using(customer_id=auth.uid() or is_admin());
create policy files_read on consultation_files for select to authenticated using(is_admin() or exists(select 1 from orders where id=order_id and customer_id=auth.uid() and status='completed'));
create policy privacy_read on privacy_requests for select to authenticated using(customer_id=auth.uid() or is_admin());
do $$ declare t text;begin foreach t in array array['payment_instructions','scheduling_settings','availability','blocked_dates','audit_logs'] loop execute format('create policy admin_read on public.%I for select to authenticated using(is_admin())',t);end loop;end $$;

create function public.audit_row() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ begin insert into audit_logs(actor_id,action,entity_id) values(auth.uid(),tg_table_name||'.'||tg_op,coalesce(to_jsonb(new)->>'id',to_jsonb(old)->>'id',to_jsonb(new)->>'service_id','settings'));return coalesce(new,old);end $$;
do $$ declare t text;begin foreach t in array array['services','payment_instructions','orders','payments','appointments','availability','blocked_dates','booking_tokens','scheduling_settings','consultation_files','privacy_requests'] loop execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_row()',t);end loop;end $$;

create function public.check_rate(p_action text,p_limit integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare n integer;begin
 if auth.uid() is null then raise exception 'Autenticação necessária';end if;
 insert into rate_limits(user_id,action) values(auth.uid(),p_action) on conflict(user_id,action) do update set hits=case when rate_limits.window_start<now()-interval '1 minute' then 1 else rate_limits.hits+1 end,window_start=case when rate_limits.window_start<now()-interval '1 minute' then now() else rate_limits.window_start end returning hits into n;
 if n>p_limit then raise exception 'Muitas tentativas. Aguarde um minuto';end if;
end $$;

-- Parse and validate the original fixed-amount STATIC Pix from the bank (EMV TLV + CRC16).
create function public.validate_pix(p_payload text,p_amount integer) returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare pos integer:=1;len integer;tag text;val text;seen text[]:='{}';amount text;currency text;country text;merchant boolean:=false;crc integer:=65535;b integer;i integer;j integer;bytes bytea;
begin
 if length(p_payload) not between 30 and 1024 or right(left(p_payload,length(p_payload)-4),4)<>'6304' then return false;end if;
 while pos<=length(p_payload) loop
  tag:=substr(p_payload,pos,2); if substr(p_payload,pos+2,2)!~'^[0-9]{2}$' or tag=any(seen) then return false;end if;
  len:=substr(p_payload,pos+2,2)::integer;val:=substr(p_payload,pos+4,len);if length(val)<>len then return false;end if;seen:=array_append(seen,tag);
  if tag='01' and val<>'11' then return false;end if;
  if tag='54' then amount:=val;elsif tag='53' then currency:=val;elsif tag='58' then country:=val;elsif tag between '26' and '51' and position('br.gov.bcb.pix' in lower(val))>0 then merchant:=true;end if;
  pos:=pos+4+len;
 end loop;
 if amount is null or amount!~'^[0-9]+\.[0-9]{2}$' or (amount::numeric*100)<>p_amount or currency<>'986' or country<>'BR' or not merchant then return false;end if;
 bytes:=convert_to(left(p_payload,length(p_payload)-4),'UTF8');
 for i in 0..length(bytes)-1 loop b:=get_byte(bytes,i);crc:=crc # (b<<8);for j in 1..8 loop if (crc & 32768)<>0 then crc:=((crc<<1) # 4129) & 65535;else crc:=(crc<<1) & 65535;end if;end loop;end loop;
 return upper(right(p_payload,4))=upper(lpad(to_hex(crc),4,'0'));
exception when others then return false;
end $$;

create function public.place_order(p_service uuid,p_name text,p_contact text,p_questions jsonb,p_context text,p_key uuid,p_accepted boolean) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare s services;pi payment_instructions;o orders;oid uuid;
begin
 perform check_rate('order',8);perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select * into o from orders where idempotency_key=p_key;
 if found then if o.customer_id<>auth.uid() then raise exception 'Pedido inválido';end if;return o.id;end if;
 if p_accepted is distinct from true or length(trim(p_name)) not between 2 and 120 or length(trim(p_contact)) not between 3 and 160 or length(p_context)>6000 then raise exception 'Revise os dados e aceite os termos';end if;
 select * into s from services where id=p_service and active for share;
 if not found then raise exception 'Serviço indisponível';end if;
 if jsonb_typeof(p_questions)<>'array' or jsonb_array_length(p_questions)<>s.question_limit or exists(select 1 from jsonb_array_elements_text(p_questions) q where length(trim(q)) not between 1 and 2000) then raise exception 'Quantidade ou conteúdo das perguntas inválido';end if;
 select * into pi from payment_instructions where service_id=s.id;
 if not found or not validate_pix(pi.pix_payload,s.price_cents) then raise exception 'Pix deste serviço ainda não está disponível. Entre em contato';end if;
 update customers set name=trim(p_name),contact=trim(p_contact) where id=auth.uid();
 insert into orders(customer_id,service_id,service_name,amount_cents,duration_minutes,name,email,contact,questions,context,pix_payload,beneficiary,idempotency_key)
 values(auth.uid(),s.id,s.name,s.price_cents,s.duration_minutes,trim(p_name),(select email from customers where id=auth.uid()),trim(p_contact),p_questions,p_context,pi.pix_payload,pi.beneficiary,p_key) returning id into oid;
 insert into payments(order_id,amount_cents) values(oid,s.price_cents);return oid;
end $$;

create function public.notify_receipt(p_order uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 perform check_rate('receipt',6);update orders set receipt_notified_at=now() where id=p_order and customer_id=auth.uid() and status='pending';if not found then raise exception 'Pedido indisponível';end if;
 -- Deliberately does not change payment or order status.
end $$;

create function public.review_payment(p_order uuid,p_approve boolean,p_reference text,p_note text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare o orders;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 select * into o from orders where id=p_order for update;
 if not found or o.status<>'pending' then raise exception 'Pedido não está pendente';end if;
 if p_approve and length(trim(p_reference)) not between 8 and 150 then raise exception 'Informe o identificador real da transferência conferida no banco';end if;
 if not p_approve and length(trim(p_note))<5 then raise exception 'Informe o motivo da rejeição';end if;
 update payments set status=case when p_approve then 'approved' else 'rejected' end,bank_reference=case when p_approve then trim(p_reference) else null end,reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(p_note,2000) where order_id=p_order;
 if p_approve then update orders set status='paid' where id=p_order;end if;
end $$;

create function public.issue_booking_token(p_order uuid,p_hash text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare o orders;cfg scheduling_settings;current_ap appointments;used integer;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 perform pg_advisory_xact_lock(707,1);select * into o from orders where id=p_order for update;
 if o.status not in ('paid','scheduled') or not exists(select 1 from payments where order_id=p_order and status='approved') then raise exception 'Pagamento não confirmado ou pedido indisponível';end if;
 select * into cfg from scheduling_settings;
 select * into current_ap from appointments where order_id=p_order and status='scheduled';
 if found then
  select count(*) into used from appointments where order_id=p_order and status='rescheduled';
  if current_ap.starts_at<now()+make_interval(hours=>cfg.reschedule_hours) or used>=cfg.max_reschedules then raise exception 'Reagendamento fora das regras. Use a alteração administrativa';end if;
 end if;
 update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null and revoked_at is null;
 insert into booking_tokens(order_id,token_hash,expires_at) values(p_order,p_hash,now()+interval '48 hours');
end $$;

-- This helper is private. It is used both for slot listing and for transactional booking.
create function public.slot_available(p_order uuid,p_start timestamptz) returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare o orders;cfg scheduling_settings;local_start timestamp;local_end timestamp;occupied timestamptz;
begin
 select * into o from orders where id=p_order;select * into cfg from scheduling_settings;
 if o.id is null or p_start<now()+make_interval(hours=>cfg.lead_hours) or p_start>now()+make_interval(days=>cfg.horizon_days) then return false;end if;
 local_start:=p_start at time zone 'America/Sao_Paulo';occupied:=p_start+make_interval(mins=>o.duration_minutes+cfg.buffer_minutes);local_end:=occupied at time zone 'America/Sao_Paulo';
 if local_start::date<>local_end::date or extract(second from local_start)<>0 then return false;end if;
 if not exists(select 1 from availability a where a.active and a.weekday=extract(dow from local_start) and local_start::time>=a.starts_at and local_end::time<=a.ends_at and mod(extract(epoch from (local_start::time-a.starts_at))::integer,cfg.step_minutes*60)=0) then return false;end if;
 if exists(select 1 from blocked_dates b where tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 if exists(select 1 from appointments a where a.status='scheduled' and a.order_id<>p_order and tstzrange(a.starts_at,a.occupied_until,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 return true;
end $$;

create function public.available_slots(p_order uuid,p_hash text,p_month date) returns table(starts_at timestamptz) language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;cfg scheduling_settings;d date;t timestamp;candidate timestamptz;a availability;begin
 perform check_rate('slots',30);select * into o from orders where id=p_order;
 if o.customer_id is distinct from auth.uid() or o.status not in ('paid','scheduled') or not exists(select 1 from payments where order_id=o.id and status='approved') then raise exception 'Acesso negado ou pagamento não confirmado';end if;
 if not exists(select 1 from booking_tokens where order_id=p_order and token_hash=p_hash and used_at is null and revoked_at is null and expires_at>now()) then raise exception 'Link inválido, expirado ou já utilizado';end if;
 if p_month<date_trunc('month',now() at time zone 'America/Sao_Paulo')::date or p_month>(now() at time zone 'America/Sao_Paulo')::date+180 then raise exception 'Mês inválido';end if;
 select * into cfg from scheduling_settings;
 for d in select gs::date from generate_series(date_trunc('month',p_month::timestamp),date_trunc('month',p_month::timestamp)+interval '1 month - 1 day',interval '1 day') gs loop
  for a in select * from availability where active and weekday=extract(dow from d) loop
   t:=d+a.starts_at;
   while t::date=d and t::time<a.ends_at loop
    candidate:=t at time zone 'America/Sao_Paulo';
    if slot_available(p_order,candidate) then starts_at:=candidate;return next;end if;
    t:=t+make_interval(mins=>cfg.step_minutes);
   end loop;
  end loop;
 end loop;
end $$;

create function public.book_internal(p_order uuid,p_start timestamptz) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$ declare o orders;cfg scheduling_settings;aid uuid;begin
 if not slot_available(p_order,p_start) then raise exception 'Horário indisponível. Escolha outro';end if;
 select * into o from orders where id=p_order;select * into cfg from scheduling_settings;
 update appointments set status='rescheduled' where order_id=p_order and status='scheduled';
 insert into appointments(order_id,customer_id,starts_at,ends_at,occupied_until) values(o.id,o.customer_id,p_start,p_start+make_interval(mins=>o.duration_minutes),p_start+make_interval(mins=>o.duration_minutes+cfg.buffer_minutes)) returning id into aid;
 update orders set status='scheduled' where id=p_order;
 return aid;
end $$;

create function public.book_appointment(p_order uuid,p_hash text,p_start timestamptz) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;tok booking_tokens;cfg scheduling_settings;ap appointments;n integer;aid uuid;begin
 perform check_rate('booking',12);perform pg_advisory_xact_lock(707,1);
 select * into o from orders where id=p_order for update;
 if o.customer_id is distinct from auth.uid() or o.status not in ('paid','scheduled') or not exists(select 1 from payments where order_id=p_order and status='approved') then raise exception 'Acesso negado ou pagamento não confirmado';end if;
 select * into tok from booking_tokens where order_id=p_order and token_hash=p_hash for update;
 if not found or tok.used_at is not null or tok.revoked_at is not null or tok.expires_at<=now() then raise exception 'Link inválido, expirado ou já utilizado';end if;
 select * into cfg from scheduling_settings;select * into ap from appointments where order_id=p_order and status='scheduled';
 if found then select count(*) into n from appointments where order_id=p_order and status='rescheduled';if ap.starts_at<now()+make_interval(hours=>cfg.reschedule_hours) or n>=cfg.max_reschedules then raise exception 'Reagendamento fora das regras';end if;end if;
 aid:=book_internal(p_order,p_start);update booking_tokens set used_at=now() where id=tok.id;return aid;
end $$;

create function public.admin_reschedule(p_order uuid,p_start timestamptz) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$ declare o orders;aid uuid;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);select * into o from orders where id=p_order for update;
 if o.status not in ('paid','scheduled') or not exists(select 1 from payments where order_id=p_order and status='approved') then raise exception 'Pedido indisponível';end if;
 aid:=book_internal(p_order,p_start);update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null;return aid;
end $$;

create function public.cancel_order(p_order uuid,p_note text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;if length(trim(p_note))<5 then raise exception 'Informe o motivo';end if;
 perform pg_advisory_xact_lock(707,1);perform 1 from orders where id=p_order for update;
 update orders set status='cancelled' where id=p_order and status<>'completed';if not found then raise exception 'Pedido indisponível';end if;
 update appointments set status='cancelled' where order_id=p_order and status='scheduled';update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null;
 insert into audit_logs(actor_id,action,entity_id) values(auth.uid(),'cancel_reason:'||left(p_note,200),p_order::text);
 -- Cancellation does not claim that money was refunded.
end $$;

create function public.save_service(p_id uuid,p_slug text,p_name text,p_description text,p_price integer,p_duration integer,p_questions integer,p_active boolean,p_pix text,p_beneficiary text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$ declare sid uuid;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if length(trim(p_pix))>0 and not validate_pix(trim(p_pix),p_price) then raise exception 'Pix inválido: use o código estático original do Nubank com o valor exato do serviço';end if;
 sid:=coalesce(p_id,gen_random_uuid());
 insert into services(id,slug,name,description,price_cents,duration_minutes,question_limit,active) values(sid,p_slug,p_name,p_description,p_price,p_duration,p_questions,p_active) on conflict(id) do update set slug=excluded.slug,name=excluded.name,description=excluded.description,price_cents=excluded.price_cents,duration_minutes=excluded.duration_minutes,question_limit=excluded.question_limit,active=excluded.active;
 if length(trim(p_pix))>0 then insert into payment_instructions(service_id,pix_payload,beneficiary) values(sid,trim(p_pix),p_beneficiary) on conflict(service_id) do update set pix_payload=excluded.pix_payload,beneficiary=excluded.beneficiary,updated_at=now();else delete from payment_instructions where service_id=sid;end if;
 return sid;
end $$;

create function public.save_availability(p_id uuid,p_weekday integer,p_start time,p_end time,p_active boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);
 insert into availability(id,weekday,starts_at,ends_at,active) values(coalesce(p_id,gen_random_uuid()),p_weekday,p_start,p_end,p_active) on conflict(id) do update set weekday=excluded.weekday,starts_at=excluded.starts_at,ends_at=excluded.ends_at,active=excluded.active;
end $$;
create function public.save_settings(p_buffer integer,p_step integer,p_lead integer,p_horizon integer,p_reschedule integer,p_max integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);
 update scheduling_settings set buffer_minutes=p_buffer,step_minutes=p_step,lead_hours=p_lead,horizon_days=p_horizon,reschedule_hours=p_reschedule,max_reschedules=p_max;
end $$;
create function public.add_block(p_start timestamptz,p_end timestamptz,p_reason text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);
 if exists(select 1 from appointments where status='scheduled' and tstzrange(starts_at,occupied_until,'[)') && tstzrange(p_start,p_end,'[)')) then raise exception 'Já existe consulta nesse intervalo. Reagende ou cancele antes de bloquear';end if;
 insert into blocked_dates(starts_at,ends_at,reason) values(p_start,p_end,p_reason);
end $$;
create function public.remove_block(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);delete from blocked_dates where id=p_id;end $$;
create function public.request_privacy(p_kind text,p_message text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin perform check_rate('privacy',3);insert into privacy_requests(customer_id,kind,message) values(auth.uid(),p_kind,p_message);end $$;
create function public.resolve_privacy(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin if not is_admin() then raise exception 'Acesso restrito';end if;update privacy_requests set status='resolved' where id=p_id;end $$;

create function public.add_consultation_file(p_order uuid,p_path text,p_kind text,p_name text,p_mime text,p_size integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if not exists(select 1 from orders where id=p_order and status in ('paid','scheduled')) or split_part(p_path,'/',1)<>p_order::text then raise exception 'Pedido ou arquivo inválido';end if;
 insert into consultation_files(order_id,path,kind,name,mime_type,size_bytes) values(p_order,p_path,p_kind,p_name,p_mime,p_size);
end $$;
create function public.complete_order(p_order uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;perform pg_advisory_xact_lock(707,1);perform 1 from orders where id=p_order for update;
 if not exists(select 1 from consultation_files where order_id=p_order and kind='audio') or not exists(select 1 from consultation_files where order_id=p_order and kind='photo') then raise exception 'Adicione pelo menos um áudio e uma foto';end if;
 update orders set status='completed' where id=p_order and status='scheduled';if not found then raise exception 'Pedido não está agendado';end if;update appointments set status='completed' where order_id=p_order and status='scheduled';update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null;
end $$;

create function public.admin_metrics(p_from timestamptz,p_to timestamptz) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 return jsonb_build_object('confirmed_cents',(select coalesce(sum(amount_cents),0) from payments where status='approved' and reviewed_at>=p_from and reviewed_at<p_to),'pending_cents',(select coalesce(sum(p.amount_cents),0) from payments p join orders o on o.id=p.order_id where p.status in ('pending','rejected') and o.status='pending' and o.created_at>=p_from and o.created_at<p_to),'customers',(select count(*) from customers),'scheduled',(select count(*) from appointments where status='scheduled'),'completed',(select count(*) from orders where status='completed' and created_at>=p_from and created_at<p_to),'daily',(select coalesce(jsonb_agg(x),'[]') from (select (reviewed_at at time zone 'America/Sao_Paulo')::date as day,sum(amount_cents) as total from payments where status='approved' and reviewed_at>=p_from and reviewed_at<p_to group by 1 order by 1) x));
end $$;

revoke execute on all functions in schema public from public,anon,authenticated;
grant execute on function is_admin() to anon,authenticated;
grant execute on function place_order(uuid,text,text,jsonb,text,uuid,boolean),notify_receipt(uuid),review_payment(uuid,boolean,text,text),issue_booking_token(uuid,text),available_slots(uuid,text,date),book_appointment(uuid,text,timestamptz),admin_reschedule(uuid,timestamptz),cancel_order(uuid,text),save_service(uuid,text,text,text,integer,integer,integer,boolean,text,text),save_availability(uuid,integer,time,time,boolean),save_settings(integer,integer,integer,integer,integer,integer),add_block(timestamptz,timestamptz,text),remove_block(uuid),request_privacy(text,text),resolve_privacy(uuid),add_consultation_file(uuid,text,text,text,text,integer),complete_order(uuid),admin_metrics(timestamptz,timestamptz) to authenticated;
commit;
