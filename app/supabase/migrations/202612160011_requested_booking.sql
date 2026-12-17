-- Horário solicitado na compra. Nenhuma solicitação bloqueia uma vaga.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=public,pg_temp;
alter table orders add column requested_start timestamptz;
create index paid_requests on orders(requested_start) where status='paid' and requested_start is not null;

-- Todos os itens, perguntas, preços e autorizações na mesma transação.
create function place_requested_checkout(p_items jsonb,p_name text,p_contact text,p_key uuid,p_accepted boolean,p_emergency boolean)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare
  root uuid; item jsonb; o orders; n integer:=0; wanted timestamptz;
  occupied tstzrange; taken tstzmultirange:='{}'; gap integer; total integer;
begin
  if auth.uid() is null or jsonb_typeof(p_items) is distinct from 'array' or p_emergency is null then raise exception 'Compra inválida';end if;
  total:=jsonb_array_length(p_items);
  if total not between 1 and 8 or (total>1 and p_emergency) then raise exception 'Confira a quantidade de leituras';end if;
  item:=p_items->0;
  if total=1 then
    root:=place_order_checkout((item->>'service')::uuid,p_name,p_contact,item->'questions',item->>'context',p_key,p_accepted,p_emergency);
  else
    root:=place_cart_checkout((select jsonb_agg(value-'start' order by ordinality) from jsonb_array_elements(p_items) with ordinality),p_name,p_contact,p_key,p_accepted);
  end if;
  select buffer_minutes into strict gap from scheduling_settings where id;
  for o in select * from orders where (id=root or cart_id=root) and customer_id=auth.uid() order by number for update loop
    item:=p_items->n;
    n:=n+1;
    if (item->>'service')::uuid is distinct from o.service_id or o.is_emergency is distinct from p_emergency
      or coalesce(item->>'start','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} ([01][0-9]|2[0-3]):[0-5][0-9]$'
      then raise exception 'Escolha um horário para cada leitura';end if;
    wanted:=(item->>'start')::timestamp at time zone 'America/Sao_Paulo';
    if o.requested_start is not null then
      if o.requested_start<>wanted then raise exception 'Este pedido já foi criado. Confira a sua conta';end if;
      continue;
    end if;
    if o.status<>'pending' or not slot_available(o.id,wanted) then raise exception 'Horário indisponível na leitura %. Atualize e escolha outro.',n;end if;
    occupied:=tstzrange(wanted,wanted+make_interval(mins=>o.duration_minutes+gap),'[)');
    if taken && occupied then raise exception 'As leituras se sobrepõem. Deixe um intervalo de % minutos entre elas.',gap;end if;
    taken:=taken+tstzmultirange(occupied);
    update orders set requested_start=wanted where id=o.id;
  end loop;
  if n<>total then raise exception 'Revise o pedido na sua conta';end if;
  return root;
end $$;

-- O cliente pode propor outro horário, sem pagar de novo ou confirmar a vaga.
create function change_requested_start(p_order uuid,p_start text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders; wanted timestamptz; gap integer;
begin
  perform check_rate('booking',12);
  perform pg_advisory_xact_lock(707,1);
  select * into o from orders where id=p_order and customer_id=auth.uid() and requested_start is not null and status in ('pending','paid') for update;
  if not found or coalesce(p_start,'') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} ([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Solicitação indisponível';end if;
  wanted:=p_start::timestamp at time zone 'America/Sao_Paulo';
  if not slot_available(o.id,wanted) then raise exception 'Horário indisponível. Atualize os horários';end if;
  select buffer_minutes into strict gap from scheduling_settings where id;
  if exists(select 1 from orders x where x.cart_id=o.cart_id and x.id<>o.id and x.status in ('pending','paid') and x.requested_start is not null
     and tstzrange(x.requested_start,x.requested_start+make_interval(mins=>x.duration_minutes+gap),'[)') &&
         tstzrange(wanted,wanted+make_interval(mins=>o.duration_minutes+gap),'[)')) then raise exception 'Outra leitura desta compra coincide com esse horário';end if;
  update orders set requested_start=wanted where id=o.id;
end $$;

create function confirm_requested_start(p_order uuid,p_start timestamptz) returns uuid
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not is_admin() then raise exception 'Acesso restrito';end if;
  perform pg_advisory_xact_lock(707,1);
  perform 1 from orders where id=p_order and status='paid' and requested_start=p_start for update;
  if not found then raise exception 'Solicitação alterada ou já atendida. Atualize a agenda';end if;
  return admin_reschedule(p_order,p_start);
end $$;

-- Bloqueia também a confirmação inicial pelo antigo fluxo de links.
create function require_request_review() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not is_admin() and exists(select 1 from orders where id=new.order_id and status='paid' and requested_start is not null)
    then raise exception 'Aguarde a confirmação da Tarotify';end if;
  return new;
end $$;
create trigger enforce_review before insert on appointments for each row execute function require_request_review();

-- Apenas o administrador acessa o destino e os recibos, separados da área pública.
create table agenda_destination(singleton boolean primary key default true check(singleton), phone text not null check(phone ~ '^55[0-9]{10,11}$'));
create table agenda_receipts(
  appointment_id uuid primary key references appointments(id) on delete cascade,
  state text not null default 'ready' check(state in ('ready','sending','accepted','failed','uncertain')),
  updated_at timestamptz not null default now()
);
alter table agenda_destination enable row level security;
alter table agenda_receipts enable row level security;
revoke all on agenda_destination,agenda_receipts from public,anon,authenticated;
grant select on agenda_destination,agenda_receipts to authenticated;
create policy owner_destination on agenda_destination for select to authenticated using(is_admin());
create policy owner_receipts on agenda_receipts for select to authenticated using(is_admin());
create function queue_agenda_receipt() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.status='scheduled' and is_admin() then
    insert into agenda_receipts(appointment_id) values(new.id);
  end if;
  return new;
end $$;
create trigger queue_receipt after insert on appointments for each row execute function queue_agenda_receipt();
create function mark_agenda_receipt(p_id uuid,p_state text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not is_admin() then raise exception 'Acesso restrito';end if;
  update agenda_receipts set state=p_state,updated_at=now() where appointment_id=p_id and
   ((p_state='sending' and state in ('ready','failed') and exists(select 1 from appointments where id=p_id and status='scheduled' and starts_at>now()))
    or (state='sending' and p_state in ('accepted','failed','uncertain')));
  return found;
end $$;
revoke all on function place_requested_checkout(jsonb,text,text,uuid,boolean,boolean),change_requested_start(uuid,text),confirm_requested_start(uuid,timestamptz),require_request_review(),queue_agenda_receipt(),mark_agenda_receipt(uuid,text) from public,anon,authenticated;
grant execute on function place_requested_checkout(jsonb,text,text,uuid,boolean,boolean),change_requested_start(uuid,text),confirm_requested_start(uuid,timestamptz),mark_agenda_receipt(uuid,text) to authenticated;

-- A antecedência vale na escolha. O administrador ainda pode confirmar antes do início.
create or replace function public.reading_fits(p_duration integer,p_emergency boolean,p_start timestamptz,p_order uuid) returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare cfg scheduling_settings;local_start timestamp;local_end timestamp;occupied timestamptz;
begin
 select * into cfg from scheduling_settings;
 if p_duration is null or p_start is null or cfg.id is null or p_start<=now() or (
   p_start<now()+make_interval(hours=>case when p_emergency then cfg.emergency_lead_hours else cfg.lead_hours end)
   and not (p_order is not null and is_admin() and exists(select 1 from orders where id=p_order and status='paid' and requested_start=p_start))
 ) or p_start>now()+make_interval(days=>cfg.horizon_days) then return false;end if;
 local_start:=p_start at time zone 'America/Sao_Paulo';occupied:=p_start+make_interval(mins=>p_duration+cfg.buffer_minutes);local_end:=occupied at time zone 'America/Sao_Paulo';
 if local_start::date<>local_end::date or extract(second from local_start)<>0 then return false;end if;
 if (select count(*) from appointments where status in ('scheduled','completed') and order_id is distinct from p_order and (starts_at at time zone 'America/Sao_Paulo')::date=local_start::date)>=cfg.daily_limit then return false;end if;
 if not exists(select 1 from availability a where a.active and a.weekday=extract(dow from local_start) and local_start::time>=a.starts_at and local_end::time<=a.ends_at and mod(extract(epoch from (local_start::time-a.starts_at))::integer,cfg.step_minutes*60)=0) and not exists(select 1 from availability_exceptions x where x.active and p_start>=x.starts_at and occupied<=x.ends_at and mod(extract(epoch from (p_start-x.starts_at))::integer,cfg.step_minutes*60)=0) then return false;end if;
 if exists(select 1 from blocked_dates b where tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 if exists(select 1 from appointments a where a.status='scheduled' and a.order_id is distinct from p_order and tstzrange(a.starts_at,a.occupied_until,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 return true;
end $$;

revoke all on function public.reading_fits(integer,boolean,timestamptz,uuid) from public,anon,authenticated;

create or replace function public.preview_slots(p_service uuid,p_order uuid,p_week integer,p_emergency boolean)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
 cfg scheduling_settings; duration integer; urgent boolean; today date;
 first_day date; last_day date; slots jsonb;
begin
 if (p_service is null)=(p_order is null) or p_week is null or p_week not between 0 and 25 or p_emergency is null then
   raise exception 'Consulta inválida';
 end if;
 if p_order is not null then
   select duration_minutes,is_emergency into duration,urgent from orders
    where id=p_order and customer_id=auth.uid() and (status='pending' or (status='paid' and requested_start is not null));
 else
   select duration_minutes,p_emergency into duration,urgent from services
    where id=p_service and active and (not p_emergency or emergency_enabled);
 end if;
 if duration is null then raise exception 'Consulta indisponível';end if;
 select * into strict cfg from scheduling_settings where id;
 today:=(now() at time zone 'America/Sao_Paulo')::date;
 first_day:=today+7*p_week;
 last_day:=least(first_day+6,today+cfg.horizon_days);
 if first_day>last_day then raise exception 'Semana fora do período de agendamento';end if;

 with days as (
   select first_day+i as d from generate_series(0,last_day-first_day) i
 ), windows as (
   select d+a.starts_at as opens,d+a.ends_at as closes
   from days join availability a on a.active and a.weekday=extract(dow from d)
   union
   select d+(x.starts_at at time zone 'America/Sao_Paulo')::time,
          d+(x.ends_at at time zone 'America/Sao_Paulo')::time
   from days join availability_exceptions x on x.active and (x.starts_at at time zone 'America/Sao_Paulo')::date=d
 ), candidates as (
   select distinct t from windows cross join lateral
     generate_series(opens,closes-interval '1 second',make_interval(mins=>cfg.step_minutes)) t
   where t::date=opens::date
 )
 select coalesce(jsonb_agg(to_char(t,'YYYY-MM-DD HH24:MI') order by t),'[]'::jsonb)
 into slots from candidates
 where reading_fits(duration,urgent,t at time zone 'America/Sao_Paulo',null);
 return jsonb_build_object('first',first_day,'last',last_day,'more',last_day<today+cfg.horizon_days,
   'duration',duration,'emergency',urgent,'slots',slots);
end $$;
revoke all on function public.preview_slots(uuid,uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.preview_slots(uuid,uuid,integer,boolean) to anon,authenticated;

commit;

-- Desativa as rotas antigas de criação, preservando os pedidos já criados.
begin;
set local search_path=public,pg_temp;
revoke execute on function place_order_checkout(uuid,text,text,jsonb,text,uuid,boolean,boolean),place_cart_checkout(jsonb,text,text,uuid,boolean) from public,anon,authenticated;
commit;
