insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('consultations','consultations',false,20971520,array['image/jpeg','image/png','image/webp','audio/mpeg','audio/ogg','audio/wav','audio/mp4']) on conflict(id) do nothing;
create policy delivery_read on storage.objects for select to authenticated using(bucket_id='consultations' and (public.is_admin() or exists(select 1 from public.consultation_files f join public.orders o on o.id=f.order_id where f.path=objects.name and o.customer_id=auth.uid() and o.status='completed')));
create policy delivery_insert on storage.objects for insert to authenticated with check(bucket_id='consultations' and public.is_admin());
create policy delivery_delete on storage.objects for delete to authenticated using(bucket_id='consultations' and public.is_admin());

