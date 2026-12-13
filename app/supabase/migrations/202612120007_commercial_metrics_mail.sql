-- Optional commercial mail remains DISABLED. No credentials or provider are stored here.
begin;
create function agenda_capacity(p_from date,p_to date) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare planned tstzmultirange;blocked tstzmultirange;occupied tstzmultirange;usable tstzmultirange;total numeric;used numeric;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_from is null or p_to is null or p_to<p_from or p_to-p_from>92 then raise exception 'Escolha um período de até 93 dias';end if;
 select coalesce(range_agg(r),'{}'::tstzmultirange) into planned from (
  select tstzrange((d::date+a.starts_at) at time zone 'America/Sao_Paulo',(d::date+a.ends_at) at time zone 'America/Sao_Paulo','[)') r
  from generate_series(p_from::timestamp,p_to::timestamp,interval '1 day') d join availability a on a.active and a.weekday=extract(dow from d)
  union all select tstzrange(greatest(starts_at,p_from::timestamp at time zone 'America/Sao_Paulo'),least(ends_at,(p_to+1)::timestamp at time zone 'America/Sao_Paulo'),'[)') from availability_exceptions where active and starts_at<(p_to+1)::timestamp at time zone 'America/Sao_Paulo' and ends_at>p_from::timestamp at time zone 'America/Sao_Paulo'
 ) x;
 select coalesce(range_agg(tstzrange(starts_at,ends_at,'[)')),'{}'::tstzmultirange) into blocked from blocked_dates where starts_at<(p_to+1)::timestamp at time zone 'America/Sao_Paulo' and ends_at>p_from::timestamp at time zone 'America/Sao_Paulo';
 select coalesce(range_agg(tstzrange(starts_at,occupied_until,'[)')),'{}'::tstzmultirange) into occupied from appointments where status in ('scheduled','completed') and starts_at<(p_to+1)::timestamp at time zone 'America/Sao_Paulo' and occupied_until>p_from::timestamp at time zone 'America/Sao_Paulo';
 usable:=planned-blocked;
 select coalesce(sum(extract(epoch from upper(x)-lower(x))/60),0) into total from unnest(usable) x;
 select coalesce(sum(extract(epoch from upper(x)-lower(x))/60),0) into used from unnest(usable*occupied) x;
 return jsonb_build_object('minutes',total,'occupied_minutes',used,'free_minutes',total-used,'occupancy_percent',case when total>0 then round(used*100/total,1) else null end);
end $$;
create function commercial_metrics(p_from timestamptz,p_to timestamptz,p_service uuid default null) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$ declare result jsonb;begin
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
 'completed',(select count(distinct a.order_id) from appointments a join orders o on o.id=a.order_id where a.status='completed' and a.ends_at>=p_from and a.ends_at<p_to and (p_service is null or o.service_id=p_service)),
 'top_services',(select coalesce(jsonb_agg(x),'[]') from (select o.service_name,count(*) as count,sum(p.amount_cents) as total from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service) group by o.service_name order by total desc) x),
 'daily',(select coalesce(jsonb_agg(x),'[]') from (select (p.reviewed_at at time zone 'America/Sao_Paulo')::date as day,sum(p.amount_cents) as total from payments p join orders o on o.id=p.order_id where p.status in ('approved','refunded') and p.reviewed_at>=p_from and p.reviewed_at<p_to and (p_service is null or o.service_id=p_service) group by 1 order by 1) x));
end $$;

create table mail_settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into mail_settings(id) values(true);
create table mail_outbox(id uuid primary key default gen_random_uuid(),event_key text unique not null,customer_id uuid not null references customers(id),order_id uuid not null references orders(id),event text not null,status text not null default 'pending' check(status in ('pending','sending','sent','failed','uncertain','suppressed')),attempts integer not null default 0,claim_id uuid,claimed_at timestamptz,sent_at timestamptz,error_code text,created_at timestamptz not null default now());
create index mail_pending on mail_outbox(created_at) where status='pending';
alter table mail_settings enable row level security;alter table mail_outbox enable row level security;
revoke all on mail_settings,mail_outbox from public,anon,authenticated;
grant select on mail_settings,mail_outbox to authenticated;
create policy mail_settings_admin on mail_settings for select to authenticated using(is_admin());
create policy mail_outbox_admin on mail_outbox for select to authenticated using(is_admin());
create trigger audit after insert or update on mail_outbox for each row execute function audit_row();
create trigger audit after update on mail_settings for each row execute function audit_row();
create function enqueue_mail_event() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if (select enabled from mail_settings) and new.order_id is not null and new.event=any(array['order_created','receipt_received','order_paid','payment_rejected','order_scheduled','appointment_rescheduled','order_cancelled','order_completed','refund_recorded','appointment_reminder']) then
 insert into mail_outbox(event_key,customer_id,order_id,event) values(new.id::text,new.customer_id,new.order_id,new.event) on conflict(event_key) do nothing;end if;return new;
end $$;
create trigger enqueue_mail after insert on notifications for each row execute function enqueue_mail_event();
create function configure_mail(p_enabled boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;if p_enabled is null then raise exception 'Configuração inválida';end if;update mail_settings set enabled=p_enabled;
end $$;
create function claim_mail() returns table(id uuid,claim_id uuid,email text,order_id uuid,event text) language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;if not (select enabled from mail_settings) then return;end if;
 -- A lost acknowledgement is ambiguous: do not resend automatically.
 update mail_outbox set status='uncertain',error_code='lease_expired' where status='sending' and claimed_at<now()-interval '5 minutes';
 -- Discard stale reminders after cancellation, rescheduling or elapsed time.
 update mail_outbox m set status='suppressed',error_code='obsolete_reminder' where m.status='pending' and m.event='appointment_reminder' and not exists (
 select 1 from appointments a join orders o on o.id=a.order_id where a.order_id=m.order_id and a.status='scheduled' and o.status='scheduled' and a.starts_at>now() and m.event_key='reminder:'||a.id::text||':'||a.starts_at::text);
 return query with candidate as (select m.id from mail_outbox m join auth.users u on u.id=m.customer_id and u.email_confirmed_at is not null where m.status='pending' order by m.created_at for update of m skip locked limit 5), claimed as (
 update mail_outbox m set status='sending',attempts=m.attempts+1,claim_id=gen_random_uuid(),claimed_at=now() from candidate c where m.id=c.id returning m.*)
 select c.id,c.claim_id,u.email,c.order_id,c.event from claimed c join auth.users u on u.id=c.customer_id and u.email_confirmed_at is not null;
end $$;
create function finish_mail(p_id uuid,p_claim uuid,p_status text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_status is null or p_status not in ('sent','failed','uncertain') then raise exception 'Situação inválida';end if;
 update mail_outbox set status=p_status,sent_at=case when p_status='sent' then now() end,error_code=case when p_status='sent' then null else 'provider_'||p_status end where id=p_id and claim_id=p_claim and status='sending';
 if not found then raise exception 'Lote expirado ou já finalizado';end if;
end $$;
-- Explicit operator retry only for failures known not to have been accepted.
create function retry_mail(p_id uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 update mail_outbox set status='pending' where id=p_id and status='failed' and attempts<5;
 if not found then raise exception 'Envio não pode ser repetido automaticamente';end if;
end $$;
create function enqueue_reminders() returns integer language plpgsql security definer set search_path=public,pg_temp as $$ declare n integer;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if not (select enabled from mail_settings) then return 0;end if;
 insert into mail_outbox(event_key,customer_id,order_id,event)
 select 'reminder:'||a.id::text||':'||a.starts_at::text,a.customer_id,a.order_id,'appointment_reminder' from appointments a join orders o on o.id=a.order_id where a.status='scheduled' and o.status='scheduled' and a.starts_at>now() and a.starts_at<=now()+interval '24 hours' on conflict(event_key) do nothing;
 get diagnostics n=row_count;return n;
end $$;
revoke all on function enqueue_mail_event() from public,anon,authenticated;
do $$ declare f regprocedure;begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname=any(array['agenda_capacity','commercial_metrics','configure_mail','claim_mail','finish_mail','retry_mail','enqueue_reminders']) loop execute 'revoke all on function '||f||' from public,anon,authenticated';execute 'grant execute on function '||f||' to authenticated';end loop;end $$;
commit;
