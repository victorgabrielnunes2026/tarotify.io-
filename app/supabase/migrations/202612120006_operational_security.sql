-- Review only. Apply after backup and explicit publication authorization. Never reapply 001–005.
begin;
create or replace function public.validate_pix(p_payload text,p_amount integer) returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare pos integer:=1;len integer;tag text;val text;seen text[]:='{}';amount text;currency text;country text;merchant boolean:=false;crc integer:=65535;b integer;i integer;j integer;bytes bytea;
begin
 if p_payload is null or p_amount is null or p_amount<=0 then return false;end if;
 if length(p_payload) not between 30 and 1024 or right(left(p_payload,length(p_payload)-4),4)<>'6304' then return false;end if;
 while pos<=length(p_payload) loop
  tag:=substr(p_payload,pos,2); if substr(p_payload,pos+2,2)!~'^[0-9]{2}$' or tag=any(seen) then return false;end if;
  len:=substr(p_payload,pos+2,2)::integer;val:=substr(p_payload,pos+4,len);if length(val)<>len then return false;end if;seen:=array_append(seen,tag);
  if tag='01' and val<>'11' then return false;end if;
  if tag='54' then amount:=val;elsif tag='53' then currency:=val;elsif tag='58' then country:=val;elsif tag between '26' and '51' and position('br.gov.bcb.pix' in lower(val))>0 then merchant:=true;end if;
  pos:=pos+4+len;
 end loop;
 if pos<>length(p_payload)+1 or not('00'=any(seen)) or left(p_payload,6)<>'000201' then return false;end if;
 if amount is null or amount!~'^[0-9]+\.[0-9]{2}$' or (amount::numeric*100)<>p_amount or currency is distinct from '986' or country is distinct from 'BR' or not merchant then return false;end if;
 bytes:=convert_to(left(p_payload,length(p_payload)-4),'UTF8');
 for i in 0..length(bytes)-1 loop b:=get_byte(bytes,i);crc:=crc # (b<<8);for j in 1..8 loop if (crc & 32768)<>0 then crc:=((crc<<1) # 4129) & 65535;else crc:=(crc<<1) & 65535;end if;end loop;end loop;
 return upper(right(p_payload,4))=upper(lpad(to_hex(crc),4,'0'));
exception when others then return false;
end $$;


create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select 1 from admin_profiles a join auth.users u on u.id=a.user_id where a.user_id=auth.uid() and u.email_confirmed_at is not null)
$$;
create function sync_customer_email() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if new.email_confirmed_at is not null and new.email is distinct from old.email then update customers set email=new.email where id=new.id;end if;return new;
end $$;
create trigger tarotify_sync_email after update of email on auth.users for each row execute function sync_customer_email();
revoke all on function sync_customer_email() from public,anon,authenticated;

-- Null input must never fall through three-valued SQL logic in the order RPC.
alter table orders add constraint order_input_lengths check(length(btrim(name)) between 2 and 120 and length(btrim(contact)) between 3 and 160 and length(context)<=6000 and jsonb_typeof(questions)='array') not valid;
-- NOT VALID preserves historical rows; PostgreSQL still enforces it on future writes.

alter table services add column category text check(length(category) between 2 and 80);
alter table services add column display_order integer not null default 0 check(display_order between 0 and 10000);
alter table services add column featured boolean;
alter table services add column image_path text check(image_path ~ '^/imagens/[a-zA-Z0-9_/-]+\.(png|jpg|jpeg|webp)$');
alter table services add column consultation_instructions text not null default '' check(length(consultation_instructions)<=2000);
create table site_settings(id boolean primary key default true check(id), contact_email text not null default 'tarotify7@gmail.com',instagram_url text not null default 'https://www.instagram.com/tarotify__/',tiktok_url text not null default '',whatsapp text not null default '',updated_at timestamptz not null default now());
insert into site_settings(id) values(true);
alter table site_settings enable row level security;
revoke all on site_settings from anon,authenticated;
grant select on site_settings to anon,authenticated;
create policy public_contacts on site_settings for select using(true);
create trigger audit after update on site_settings for each row execute function audit_row();

create function save_service_presentation(p_id uuid,p_category text,p_order integer,p_featured boolean,p_image text,p_instructions text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_category is null or p_order is null or p_featured is null or p_image is null or p_instructions is null then raise exception 'Dados incompletos';end if;
 update services set category=btrim(p_category),display_order=p_order,featured=p_featured,image_path=nullif(p_image,''),consultation_instructions=p_instructions where id=p_id;
 if not found then raise exception 'Serviço não encontrado';end if;
end $$;
create function save_site_settings(p_email text,p_instagram text,p_tiktok text,p_whatsapp text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if p_email is null or p_email!~'^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(p_email)>254 or p_instagram is null or p_tiktok is null or p_whatsapp is null or length(p_instagram)>250 or length(p_tiktok)>250 or (p_instagram<>'' and p_instagram!~'^https://(www\.)?instagram\.com/[A-Za-z0-9_.]+/?$') or (p_tiktok<>'' and p_tiktok!~'^https://(www\.)?tiktok\.com/@[A-Za-z0-9_.]+/?$') or (p_whatsapp<>'' and p_whatsapp!~'^[0-9]{10,15}$') then raise exception 'Contatos inválidos';end if;
 update site_settings set contact_email=p_email,instagram_url=p_instagram,tiktok_url=p_tiktok,whatsapp=p_whatsapp,updated_at=now();
end $$;

create function operational_diagnostics() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 return jsonb_build_object('database_verified',true,'confirmed_admin',true,
 'weekly_ranges',(select count(*) from availability where active),
 'exception_ranges',(select count(*) from availability_exceptions where active and ends_at>now()),
 'pix_global_active',(select active from payment_settings),
 'pending_receipts',(select count(*) from orders where status='pending' and receipt_notified_at is not null),
 'paid_without_booking',(select count(*) from orders where status='paid'),
 'awaiting_delivery',(select count(*) from orders o where o.status='scheduled' and exists(select 1 from appointments a where a.order_id=o.id and a.status='scheduled' and a.ends_at<now())),
 'upcoming',(select count(*) from appointments where status='scheduled' and starts_at between now() and now()+interval '7 days'),
 'support',(select count(*) from privacy_requests where status='open' and kind='support'),
 'privacy',(select count(*) from privacy_requests where status='open' and kind<>'support'),
 'services',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'active',s.active,'normal_valid',coalesce(p.active,false) and validate_pix(p.pix_payload,s.price_cents),'emergency_valid',s.emergency_enabled and validate_pix(p.emergency_payload,round(s.price_cents*1.5)::integer),'normal_image',p.qr_path is not null,'emergency_image',p.emergency_qr_path is not null)),'[]') from services s left join payment_instructions p on p.service_id=s.id));
end $$;
revoke all on function save_service_presentation(uuid,text,integer,boolean,text,text),save_site_settings(text,text,text,text),operational_diagnostics() from public,anon,authenticated;
grant execute on function save_service_presentation(uuid,text,integer,boolean,text,text),save_site_settings(text,text,text,text),operational_diagnostics() to authenticated;
create index orders_status_created on orders(status,created_at);
create index payments_reviewed on payments(reviewed_at) where status in ('approved','refunded');
create index appointments_start_status on appointments(starts_at,status);
create index receipts_order_created on payment_receipts(order_id,created_at);
create function set_verified_pix_image(p_service uuid,p_path text,p_emergency boolean,p_payload text) returns void language plpgsql security definer set search_path=public,pg_temp as $$ declare pi payment_instructions;sv services;begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 select * into sv from services where id=p_service for update;
 select * into pi from payment_instructions where service_id=p_service for update;
 if pi.service_id is null or p_payload is null or p_emergency is null or p_payload is distinct from (case when p_emergency then pi.emergency_payload else pi.pix_payload end) or not validate_pix(p_payload,case when p_emergency then round(sv.price_cents*1.5)::integer else sv.price_cents end) then raise exception 'O Pix mudou. Valide novamente a imagem';end if;
 perform set_pix_image(p_service,p_path,p_emergency);
end $$;
revoke all on function set_pix_image(uuid,text,boolean),set_verified_pix_image(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function set_verified_pix_image(uuid,text,boolean,text) to authenticated;
commit;
