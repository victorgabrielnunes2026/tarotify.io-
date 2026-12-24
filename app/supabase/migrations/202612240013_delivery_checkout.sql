-- Entrega digital em até 48 horas. Preserva pedidos e compromissos anteriores.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=public,pg_temp;

create function public.place_delivery_checkout(p_items jsonb,p_name text,p_contact text,p_key uuid,p_accepted boolean,p_emergency boolean)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare root uuid; item jsonb; o orders; n integer:=0; total integer;
begin
 if auth.uid() is null or jsonb_typeof(p_items) is distinct from 'array' or p_emergency is null
   or p_key is null or p_accepted is distinct from true then raise exception 'Compra inválida';end if;
 total:=jsonb_array_length(p_items);
 if total not between 1 and 8 or (total>1 and p_emergency) then raise exception 'Confira a quantidade de leituras';end if;
 item:=p_items->0;
 if total=1 then
   if jsonb_typeof(item) is distinct from 'object' or item-array['service','questions','context']::text[] <> '{}'::jsonb
     or jsonb_typeof(item->'context') is distinct from 'string' then raise exception 'Leitura inválida';end if;
   root:=place_order_checkout((item->>'service')::uuid,p_name,p_contact,item->'questions',item->>'context',p_key,true,p_emergency);
 else
   root:=place_cart_checkout(p_items,p_name,p_contact,p_key,true);
 end if;
 -- A repetição da chave não pode trocar serviços ou reutilizar uma solicitação antiga.
 for o in select * from orders where (id=root or cart_id=root) and customer_id=auth.uid() order by number loop
   item:=p_items->n;
   if o.requested_start is not null or o.service_id is distinct from (item->>'service')::uuid
     or o.is_emergency is distinct from p_emergency or item ? 'start'
     then raise exception 'Revise o pedido na sua conta';end if;
   n:=n+1;
 end loop;
 if n<>total then raise exception 'Revise o pedido na sua conta';end if;
 return root;
end $$;
revoke all on function place_requested_checkout(jsonb,text,text,uuid,boolean,boolean),
 place_delivery_checkout(jsonb,text,text,uuid,boolean,boolean) from public,anon,authenticated;
grant execute on function place_delivery_checkout(jsonb,text,text,uuid,boolean,boolean) to authenticated;

-- Sem reserva nem link para entregas digitais, mesmo por chamadas diretas.
create or replace function public.require_request_review() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if exists(select 1 from orders where id=new.order_id and status='paid' and requested_start is null)
 then raise exception 'Esta leitura é entregue por foto e áudio em até 48 horas';end if;
 if not is_admin() and exists(select 1 from orders where id=new.order_id and status='paid' and requested_start is not null)
 then raise exception 'Aguarde a confirmação da Tarotify';end if;
 return new;
end $$;
revoke all on function require_request_review() from public,anon,authenticated;
create trigger delivery_no_booking_link before insert on booking_tokens for each row execute function require_request_review();

alter table public.orders add column delivered_at timestamptz;
create or replace function public.complete_order(p_order uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 perform pg_advisory_xact_lock(707,1);
 perform 1 from orders where id=p_order and (status='scheduled' or (status='paid' and requested_start is null)) for update;
 if not found or not exists(select 1 from payments where order_id=p_order and status='approved'
   and (provider_status is null or provider_status='approved')) then raise exception 'Confirme o pagamento antes de entregar';end if;
 if not exists(select 1 from consultation_files where order_id=p_order and kind='audio')
   or not exists(select 1 from consultation_files where order_id=p_order and kind='photo')
 then raise exception 'Adicione pelo menos um áudio e uma foto';end if;
 update orders set status='completed',delivered_at=now() where id=p_order;
 update appointments set status='completed' where order_id=p_order and status='scheduled';
 update booking_tokens set revoked_at=now() where order_id=p_order and used_at is null;
end $$;
revoke all on function complete_order(uuid) from public,anon,authenticated;
grant execute on function complete_order(uuid) to authenticated;

create or replace function notify_order_event() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare cid uuid; oid uuid;ev text;msg text;begin
 if tg_table_name='orders' then
  cid:=new.customer_id;oid:=new.id;
  if tg_op='INSERT' then ev:='order_created';msg:='Pedido criado. O prazo de entrega de até 48 horas começa com a confirmação do pagamento.';
  elsif new.status=old.status then return new;
  else ev:='order_'||new.status;msg:=case new.status when 'paid' then case when new.requested_start is null then 'Pagamento aprovado. Você receberá a foto e o áudio na sua conta em até 48 horas.' else 'Pagamento aprovado. Aguarde a confirmação da Tarotify.' end when 'scheduled' then 'Consulta confirmada na plataforma.' when 'cancelled' then 'Consulta cancelada. Consulte seu pedido.' when 'completed' then 'Consulta concluída. Sua foto e áudio estão disponíveis.' else 'Pedido atualizado.' end;end if;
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

create or replace function public.preview_slots(p_service uuid,p_order uuid,p_week integer,p_emergency boolean)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
 cfg scheduling_settings; duration integer; urgent boolean; today date;
 first_day date; last_day date; slots jsonb;
begin
 if (p_service is null)=(p_order is null) or p_week is null or p_week not between 0 and 25 or p_emergency is null then
   raise exception 'Consulta inválida';
 end if;
 if p_service is not null then raise exception 'Consulta indisponível';end if;
 select duration_minutes,is_emergency into duration,urgent from orders
  where id=p_order and customer_id=auth.uid() and status in ('pending','paid') and requested_start is not null;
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
grant execute on function public.preview_slots(uuid,uuid,integer,boolean) to authenticated;

-- A conclusão conta mesmo sem registro na agenda.
create or replace function public.commercial_metrics(p_from timestamptz,p_to timestamptz,p_service uuid default null) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$ declare result jsonb;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_from is null or p_to is null or p_to<p_from or p_to-p_from>interval '367 days' then raise exception 'Período inválido';end if;
 result:=finance_overview(p_from,p_to);
 return result||jsonb_build_object(
 'gross_cents',(select coalesce(sum(p.amount_cents),0) from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service)),
 'refund_cents',(select coalesce(sum(r.amount_cents),0) from refunds r join orders o on o.id=r.order_id where r.created_at>=p_from and r.created_at<p_to and (p_service is null or o.service_id=p_service)),
 'average_cents',(select coalesce(round(avg(p.amount_cents)),0) from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service)),
 'approved_count',(select count(*) from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service)),
 'active_customers',(select count(distinct o.customer_id) from orders o join payments p on p.order_id=o.id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service)),
 'recurring_customers',(select count(*) from (select o.customer_id from orders o join payments p on p.order_id=o.id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service) group by o.customer_id having count(*)>1) x),
 'completed',(select count(distinct o.id) from orders o left join appointments a on a.order_id=o.id and a.status='completed' where o.status='completed' and coalesce(o.delivered_at,a.ends_at)>=p_from and coalesce(o.delivered_at,a.ends_at)<p_to and (p_service is null or o.service_id=p_service)),
 'top_services',(select coalesce(jsonb_agg(x),'[]') from (select o.service_name,count(*) as count,sum(p.amount_cents) as total from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service) group by o.service_name order by total desc) x),
 'daily',(select coalesce(jsonb_agg(x),'[]') from (select (p.reviewed_at at time zone 'America/Sao_Paulo')::date as day,sum(p.amount_cents) as total from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service) group by 1 order by 1) x));
end $$;

commit;
