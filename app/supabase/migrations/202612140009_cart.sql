-- Uma preferência por carrinho, uma reserva e um valor contábil por leitura.
begin;
set local lock_timeout='5s';
set local statement_timeout='120s';
set local search_path=public,pg_temp;

alter table orders add column cart_id uuid references orders(id);
create index orders_cart_idx on orders(cart_id) where cart_id is not null;

create function place_cart_checkout(p_items jsonb,p_name text,p_contact text,p_key uuid,p_accepted boolean)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare
 item jsonb; root_id uuid; oid uuid; previous orders;
 total integer:=0; price integer;
begin
 if auth.uid() is null or not checkout_open() then raise exception 'Contratações temporariamente indisponíveis';end if;
 if p_accepted is distinct from true or p_key is null or jsonb_typeof(p_items) is distinct from 'array'
    or jsonb_array_length(p_items) not between 2 and 8 then raise exception 'Carrinho inválido';end if;
 -- Mesma ordem de bloqueio de place_order_checkout, inclusive no primeiro acesso.
 insert into rate_limits(user_id,action,hits) values(auth.uid(),'order',0)
 on conflict(user_id,action) do nothing;
 perform 1 from rate_limits where user_id=auth.uid() and action='order' for update;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select * into previous from orders where idempotency_key=p_key;
 if found then
  if previous.customer_id<>auth.uid() or previous.cart_id is distinct from previous.id then raise exception 'Pedido inválido';end if;
  return previous.id;
 end if;
 for item in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(item) is distinct from 'object' or item-array['service','questions','context']::text[] <> '{}'::jsonb
     or jsonb_typeof(item->'context') is distinct from 'string' then raise exception 'Leitura inválida';end if;
  -- Reutiliza o preço, a validação das perguntas e o limite por conta de 008.
  oid:=place_order_checkout((item->>'service')::uuid,p_name,p_contact,item->'questions',item->>'context',
         case when root_id is null then p_key else gen_random_uuid() end,true,false);
  root_id:=coalesce(root_id,oid);
  update orders set cart_id=root_id where id=oid returning amount_cents into strict price;
  total:=total+price;
 end loop;
 if total>1500000 then raise exception 'Valor acima do limite do checkout';end if;
 return root_id;
end $$;
revoke all on function place_cart_checkout(jsonb,text,text,uuid,boolean) from public,anon,authenticated;
grant execute on function place_cart_checkout(jsonb,text,text,uuid,boolean) to authenticated;

create function mp_checkout_items(p_order uuid) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_agg(jsonb_build_object('id',service_id,'title','Tarotify — '||service_name,
  'quantity',qty,'currency_id','BRL','unit_price',amount_cents/100.0) order by first_number)
 from (select service_id,service_name,amount_cents,count(*) qty,min(number) first_number
  from orders where (cart_id=p_order or (id=p_order and cart_id is null)) and auth.role()='service_role'
  group by service_id,service_name,amount_cents) grouped
$$;
revoke all on function mp_checkout_items(uuid) from public,anon,authenticated;
grant execute on function mp_checkout_items(uuid) to service_role;

create or replace function claim_mp_checkout(p_order uuid,p_customer uuid,p_claim uuid,p_collector text,p_live boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;c mp_checkouts;begin
 if auth.role() is distinct from 'service_role' then raise exception 'Acesso restrito';end if;
 select * into o from orders where id=p_order for update;
 if o.id is null or o.customer_id is distinct from p_customer or o.payment_provider<>'mercadopago' or o.status<>'pending' then raise exception 'Pedido indisponível';end if;
 if coalesce(o.cart_id,o.id)<>p_order then raise exception 'Use o pedido principal';end if;
 perform 1 from orders where cart_id=p_order order by number for update;
 if exists(select 1 from orders where cart_id=p_order and
   (customer_id<>p_customer or status<>'pending' or payment_provider<>'mercadopago')) then
  raise exception 'Carrinho indisponível';
 end if;
 if not exists(select 1 from auth.users where id=p_customer and email_confirmed_at is not null) then raise exception 'Confirme seu e-mail';end if;
 if not checkout_open() then raise exception 'Contratações temporariamente indisponíveis';end if;
 select * into c from mp_checkouts where order_id=p_order;
 if found then
  if c.collector_id is distinct from p_collector or c.live_mode is distinct from p_live or c.checkout_url is null or c.expires_at<=now() then raise exception 'Checkout em conferência ou expirado. Contate a Tarotify';end if;
  return jsonb_build_object('checkout_url',c.checkout_url);
 end if;
 insert into mp_checkouts(order_id,claim_id,collector_id,live_mode) values(p_order,p_claim,p_collector,p_live);
 if o.cart_id is not null then return jsonb_build_object('items',mp_checkout_items(p_order));end if;
 return jsonb_build_object('service_id',o.service_id,'service_name',o.service_name,'amount_cents',o.amount_cents);
end $$;

create or replace function apply_mp_payment(p_order uuid,p_payment text,p_collector text,p_live boolean,p_amount integer,p_refunded integer,p_status text,p_updated timestamptz) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare o orders;p payments;c mp_checkouts;eid uuid;returned integer;
 remaining integer; allocated integer; payment_ref text; total bigint;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Acesso restrito';end if;
 -- Same lock order as booking/cancellation; payment reversal cannot race a reservation.
 perform pg_advisory_xact_lock(707,1);select * into o from orders where id=p_order for update;
 select * into c from mp_checkouts where order_id=p_order;
 select sum(amount_cents) into total from orders where id=p_order or cart_id=p_order;
 if coalesce(o.cart_id,o.id)<>p_order or p_amount is null or o.id is null or c.order_id is null or c.preference_id is null or o.payment_provider<>'mercadopago' or p_amount is distinct from total or p_collector is distinct from c.collector_id or p_live is distinct from c.live_mode or p_refunded is null or p_refunded<0 or p_refunded>p_amount or p_payment is null or p_payment!~'^[0-9]{1,30}$' or p_updated is null or p_status is null or p_status not in ('pending','in_process','authorized','approved','rejected','cancelled','refunded','charged_back','in_mediation') then raise exception 'Pagamento incompatível';end if;
 if p_status='refunded' and p_refunded<>p_amount then raise exception 'Estorno total divergente';end if;
 if exists(select 1 from mp_payment_events where payment_id=p_payment and order_id<>p_order) then raise exception 'Pagamento já associado a outro pedido';end if;
 if exists(select 1 from mp_payment_events where payment_id=p_payment and provider_updated_at>=p_updated) then return;end if;
 insert into mp_payment_events(order_id,payment_id,status,amount_cents,refunded_cents,provider_updated_at) values(p_order,p_payment,p_status,p_amount,p_refunded,p_updated) returning id into eid;
 select * into p from payments where order_id=p_order for update;
 if p.provider_payment_id is not null and p.provider_payment_id<>p_payment then
  update mp_payment_events set outcome='additional_payment_requires_review' where id=eid;return;
 end if;
 select coalesce(sum(amount_cents),0) into returned from refunds where order_id in (select id from orders where id=p_order or cart_id=p_order);
 if p_refunded<returned or (p.provider_status in ('refunded','charged_back') and p_status not in ('refunded','charged_back')) then update mp_payment_events set outcome='terminal_state_preserved' where id=eid;return;end if;
 -- O Mercado Pago informa o estorno acumulado da compra. Distribuir uma vez,
 -- da última leitura para a primeira, sem tocar nas demais reservas.
 remaining:=p_refunded;
 for o in select * from orders where id=p_order or cart_id=p_order order by number desc for update loop
  select * into strict p from payments where order_id=o.id for update;
  allocated:=least(remaining,o.amount_cents);
  remaining:=remaining-allocated;
  payment_ref:=case when o.id=p_order then p_payment else p_payment||':'||o.number end;
  update payments set provider_status=p_status,provider_updated_at=p_updated where order_id=o.id;
  if p_status='approved' and allocated=0 and p.status<>'approved' then
   update payments set status='approved',provider_payment_id=payment_ref,bank_reference='mp:'||payment_ref,reviewed_at=now(),reviewed_by=null,review_note='Confirmação verificada pela API do Mercado Pago' where order_id=o.id;
   -- A late approval never reopens an administratively cancelled/completed order.
   update orders set status='paid' where id=o.id and status='pending';
   if o.status='cancelled' then update mp_payment_events set outcome='paid_cancelled_order_requires_review' where id=eid;end if;
  elsif p_status in ('refunded','charged_back','in_mediation') or allocated>0 then
   update payments set status=case when p_status='refunded' or allocated>0 then 'refunded' else 'rejected' end,provider_payment_id=payment_ref,bank_reference='mp:'||payment_ref,reviewed_at=coalesce(reviewed_at,now()),reviewed_by=null,review_note='Mercado Pago: '||p_status||'. Confira a conciliação.' where order_id=o.id;
   select coalesce(sum(amount_cents),0) into returned from refunds where order_id=o.id;
   if allocated>returned then insert into refunds(order_id,amount_cents,bank_reference,reason,actor_id) values(o.id,allocated-returned,'mp:'||payment_ref||':refund:'||allocated,'Devolução verificada pela API do Mercado Pago',null);end if;
   update orders set status='cancelled' where id=o.id and status<>'completed';
   update appointments set status='cancelled' where order_id=o.id and status='scheduled';
   update booking_tokens set revoked_at=now() where order_id=o.id and used_at is null and revoked_at is null;
  elsif p_status in ('rejected','cancelled') and p.status<>'approved' then
   update payments set status='rejected',review_note='Mercado Pago: '||p_status where order_id=o.id;
  end if;
 end loop;
 if p_refunded>0 and p_refunded<p_amount then
  update mp_payment_events set outcome='partial_refund_requires_review' where id=eid;
 end if;
 update mp_payment_events set outcome='applied' where id=eid and outcome='received';
end $$;

commit;
