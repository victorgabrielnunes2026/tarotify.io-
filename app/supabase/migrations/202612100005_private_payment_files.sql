begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('receipts','receipts',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']),
('pix-qr','pix-qr',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy receipt_objects_read on storage.objects for select to authenticated using(bucket_id='receipts' and (is_admin() or exists(select 1 from orders o where o.id::text=split_part(objects.name,'/',1) and o.customer_id=auth.uid())));
create policy receipt_objects_insert on storage.objects for insert to authenticated with check(bucket_id='receipts' and exists(select 1 from orders o where o.id::text=split_part(objects.name,'/',1) and o.customer_id=auth.uid() and o.status='pending'));
create policy receipt_objects_delete on storage.objects for delete to authenticated using(bucket_id='receipts' and (is_admin() or (exists(select 1 from orders o where o.id::text=split_part(objects.name,'/',1) and o.customer_id=auth.uid() and o.status='pending') and not exists(select 1 from payment_receipts r where r.path=objects.name))));
create policy pix_objects_read on storage.objects for select to authenticated using(bucket_id='pix-qr' and (is_admin() or exists(select 1 from orders o where o.qr_path=objects.name and o.customer_id=auth.uid())));
create policy pix_objects_insert on storage.objects for insert to authenticated with check(bucket_id='pix-qr' and is_admin());
create policy pix_objects_delete on storage.objects for delete to authenticated using(bucket_id='pix-qr' and is_admin() and not exists(select 1 from orders o where o.qr_path=objects.name));
create function submit_payment_receipt(p_order uuid,p_path text,p_name text,p_mime text,p_size integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 perform check_rate('receipt_upload',10);perform 1 from orders where id=p_order and customer_id=auth.uid() and status='pending' for update;if not found then raise exception 'Pedido indisponível';end if;
 if split_part(p_path,'/',1)<>p_order::text or not exists(select 1 from storage.objects where bucket_id='receipts' and name=p_path) or p_mime not in ('image/jpeg','image/png','image/webp','application/pdf') or length(p_name)>150 then raise exception 'Arquivo inválido';end if;
 insert into payment_receipts(order_id,customer_id,path,name,mime_type,size_bytes) values(p_order,auth.uid(),p_path,p_name,p_mime,p_size) on conflict(path) do nothing;
 update orders set receipt_notified_at=now() where id=p_order;
 -- Receipt submission NEVER changes payment approval.
end $$;
create function set_pix_image(p_service uuid,p_path text,p_emergency boolean) returns void language plpgsql security definer set search_path=public,pg_temp as $$ begin
 if not is_admin() then raise exception 'Acesso restrito';end if;
 if split_part(p_path,'/',1)<>p_service::text or not exists(select 1 from storage.objects where bucket_id='pix-qr' and name=p_path) then raise exception 'Arquivo inválido';end if;
 update payment_instructions set qr_path=case when p_emergency then qr_path else p_path end,emergency_qr_path=case when p_emergency then p_path else emergency_qr_path end,updated_at=now() where service_id=p_service;
 if not found then raise exception 'Cadastre primeiro o Pix deste serviço';end if;
end $$;
revoke all on function submit_payment_receipt(uuid,text,text,text,integer),set_pix_image(uuid,text,boolean) from public,anon,authenticated;
grant execute on function submit_payment_receipt(uuid,text,text,text,integer),set_pix_image(uuid,text,boolean) to authenticated;
commit;
