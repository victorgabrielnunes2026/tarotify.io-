-- Tarotify: dados financeiros mínimos do pagamento verificado.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=public,pg_temp;
create table mp_financial_details (
 payment_id text primary key check(payment_id ~ '^[0-9]{1,30}$'),
 order_id uuid not null unique references orders(id),
 approved_at timestamptz,
 method text not null check(method in ('pix','credit','debit','boleto','other','unknown')),
 fees integer check(fees>=0),
 updated_at timestamptz not null
);
alter table mp_financial_details enable row level security;
revoke all on mp_financial_details from public,anon,authenticated;

create function apply_mp_finance(p_order uuid,p_payment text,p_collector text,p_live boolean,p_amount integer,p_refunded integer,p_status text,p_updated timestamptz,p_approved timestamptz,p_method text,p_fees integer)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Acesso restrito';end if;
 perform apply_mp_payment(p_order,p_payment,p_collector,p_live,p_amount,p_refunded,p_status,p_updated);
 -- Não vincula tentativas extras nem eventos atrasados ou rejeitados.
 if exists(select 1 from payments p join mp_checkouts c on c.order_id=p.order_id
  where p.order_id=p_order and p.provider_payment_id=p_payment and c.live_mode=p_live and c.collector_id=p_collector
    and p.provider_updated_at=p_updated and p.provider_status=p_status
    and exists(select 1 from mp_payment_events e where e.payment_id=p_payment and e.order_id=p_order
      and e.provider_updated_at=p_updated and e.amount_cents=p_amount and e.refunded_cents=p_refunded and e.status=p_status)) then
  insert into mp_financial_details as f values(p_payment,p_order,p_approved,p_method,p_fees,p_updated)
  on conflict(payment_id) do update set
    approved_at=coalesce(f.approved_at,excluded.approved_at),
    method=case when excluded.method='unknown' then f.method else excluded.method end,
    fees=case when f.updated_at=excluded.updated_at then coalesce(excluded.fees,f.fees) else excluded.fees end,
    updated_at=excluded.updated_at
  where f.order_id=excluded.order_id and f.updated_at<=excluded.updated_at;
 end if;
end $$;
revoke all on function apply_mp_finance(uuid,text,text,boolean,integer,integer,text,timestamptz,timestamptz,text,integer) from public,anon,authenticated;
grant execute on function apply_mp_finance(uuid,text,text,boolean,integer,integer,text,timestamptz,timestamptz,text,integer) to service_role;

-- Uma fotografia consistente, sem consultar nem retornar os dados pessoais dos clientes.
create function financial_export(p_from date,p_to date,p_service uuid,p_method text,p_status text)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_from is null or p_to is null or p_from>p_to or p_from<'1901-01-01' or p_to>'9999-12-31' or p_to-p_from>3660 then raise exception 'Período inválido';end if;
 with base as (
 select o.number,root.number as basket,o.service_id,o.service_name,o.status as order_state,
   (o.created_at at time zone 'America/Sao_Paulo')::date as created,
   case when p.status in ('approved','refunded') and p.provider_status in ('approved','refunded')
    and split_part(p.provider_payment_id,':',1)=rp.provider_payment_id and c.live_mode
    then (coalesce(d.approved_at,p.reviewed_at) at time zone 'America/Sao_Paulo')::date end as paid,
   p.status as payment_state,p.provider_status,coalesce(d.method,'unknown') as method,
   o.amount_cents as due,d.fees,
   coalesce((select sum(r.amount_cents) from refunds r where r.order_id=o.id),0)::int as returned,
   sum(o.amount_cents) over (partition by root.id order by o.number) as running,
   sum(o.amount_cents) over (partition by root.id) as total
 from orders o join orders root on root.id=coalesce(o.cart_id,o.id)
 join payments p on p.order_id=o.id join payments rp on rp.order_id=root.id
 left join mp_checkouts c on c.order_id=root.id
 left join mp_financial_details d on d.order_id=root.id and d.payment_id=rp.provider_payment_id and d.updated_at=rp.provider_updated_at
 where o.payment_provider='mercadopago' and c.live_mode is distinct from false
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
