-- Disponibilidade informativa. Sem criação de pedido, token ou reserva.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=public,pg_temp;

-- Mesma validação para prévia, agendamento e reagendamento. Na prévia
-- p_order é nulo para não excluir nenhuma reserva do cálculo.
create function public.reading_fits(p_duration integer,p_emergency boolean,p_start timestamptz,p_order uuid) returns boolean language plpgsql stable security definer set search_path=public,pg_temp as $$
declare cfg scheduling_settings;local_start timestamp;local_end timestamp;occupied timestamptz;
begin
 select * into cfg from scheduling_settings;
 if p_duration is null or p_start is null or cfg.id is null or p_start<now()+make_interval(hours=>case when p_emergency then cfg.emergency_lead_hours else cfg.lead_hours end) or p_start>now()+make_interval(days=>cfg.horizon_days) then return false;end if;
 local_start:=p_start at time zone 'America/Sao_Paulo';occupied:=p_start+make_interval(mins=>p_duration+cfg.buffer_minutes);local_end:=occupied at time zone 'America/Sao_Paulo';
 if local_start::date<>local_end::date or extract(second from local_start)<>0 then return false;end if;
 if (select count(*) from appointments where status in ('scheduled','completed') and order_id is distinct from p_order and (starts_at at time zone 'America/Sao_Paulo')::date=local_start::date)>=cfg.daily_limit then return false;end if;
 if not exists(select 1 from availability a where a.active and a.weekday=extract(dow from local_start) and local_start::time>=a.starts_at and local_end::time<=a.ends_at and mod(extract(epoch from (local_start::time-a.starts_at))::integer,cfg.step_minutes*60)=0) and not exists(select 1 from availability_exceptions x where x.active and p_start>=x.starts_at and occupied<=x.ends_at and mod(extract(epoch from (p_start-x.starts_at))::integer,cfg.step_minutes*60)=0) then return false;end if;
 if exists(select 1 from blocked_dates b where tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 if exists(select 1 from appointments a where a.status='scheduled' and a.order_id is distinct from p_order and tstzrange(a.starts_at,a.occupied_until,'[)') && tstzrange(p_start,occupied,'[)')) then return false;end if;
 return true;
end $$;

revoke all on function public.reading_fits(integer,boolean,timestamptz,uuid) from public,anon,authenticated;

create or replace function public.slot_available(p_order uuid,p_start timestamptz)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select reading_fits(duration_minutes,is_emergency,p_start,id)
                  from orders where id=p_order),false)
$$;
revoke all on function public.slot_available(uuid,timestamptz) from public,anon,authenticated;

-- Semana relativa a hoje em Brasília. Para pedidos já criados prevalecem
-- a duração e a modalidade gravadas na venda, mesmo se o catálogo mudar.
create function public.preview_slots(p_service uuid,p_order uuid,p_week integer,p_emergency boolean)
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
    where id=p_order and customer_id=auth.uid() and status='pending';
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
