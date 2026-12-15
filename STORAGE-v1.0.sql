-- Run after v0.7.2. Creates only two Pinyin Lab buckets and scoped policies.
-- If these names already exist for another purpose, STOP and choose unique names.
begin;
insert into storage.buckets (id,name,public,file_size_limit)
values ('pinyin-lab-audio','pinyin-lab-audio',true,52428800),
       ('pinyin-lab-private','pinyin-lab-private',false,52428800)
on conflict (id) do nothing;
-- Fail if an existing bucket has unexpected public/private access.
do $$ begin
 if not exists(select 1 from storage.buckets where id='pinyin-lab-audio' and public)
 or not exists(select 1 from storage.buckets where id='pinyin-lab-private' and not public)
 then raise exception 'Unexpected bucket privacy settings'; end if;
end $$;
-- Public default audio is uploaded only by the project administrator (dashboard or local server-side uploader).
-- Private backups are owned by the authenticated user path. No anonymous access.
drop policy if exists pl_private_read on storage.objects;
create policy pl_private_read on storage.objects for select to authenticated
using (bucket_id='pinyin-lab-private' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists pl_private_insert on storage.objects;
create policy pl_private_insert on storage.objects for insert to authenticated
with check (bucket_id='pinyin-lab-private' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists pl_private_delete on storage.objects;
create policy pl_private_delete on storage.objects for delete to authenticated
using (bucket_id='pinyin-lab-private' and (storage.foldername(name))[1]=(select auth.uid()::text));
-- A restrictive guard prevents broad legacy permissive policies on the shared project
-- from giving other users access to these two buckets. Other buckets are unaffected.
drop policy if exists pl_storage_scope_guard on storage.objects;
create policy pl_storage_scope_guard on storage.objects as restrictive for all to anon, authenticated
using (bucket_id not in ('pinyin-lab-audio','pinyin-lab-private') or
       (bucket_id='pinyin-lab-private' and (storage.foldername(name))[1]=(select auth.uid()::text)))
with check (bucket_id not in ('pinyin-lab-audio','pinyin-lab-private') or
       (bucket_id='pinyin-lab-private' and (storage.foldername(name))[1]=(select auth.uid()::text)));
commit;
-- Important: PostgreSQL permissive policies combine with OR. Inspect old Storage policies:
select policyname,cmd,roles,qual,with_check from pg_policies where schemaname='storage' and tablename='objects';
