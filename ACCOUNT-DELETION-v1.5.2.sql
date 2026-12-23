-- Pinyin Lab 1.5.2. Run once in the SQL Editor of the dedicated Pinyin Lab
-- Supabase project, after SUPABASE.sql and STORAGE-v1.0.sql.
-- Installs permissions and functions only. Running this file deletes no accounts.
-- Do not install on a project where the same Auth users belong to other apps.
begin;

-- An old access token can outlive the user. Prevent it from recreating files.
-- Lock the user until a concurrent private upload commits or rolls back.
create or replace function pinyin_lab.pl_storage_owner_active()
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  perform 1 from auth.users u where u.id = auth.uid() for key share;
  return found;
end;
$$;
revoke all on function pinyin_lab.pl_storage_owner_active() from public, anon, authenticated;
grant execute on function pinyin_lab.pl_storage_owner_active() to authenticated;

drop policy if exists pl_require_account_insert on storage.objects;
create policy pl_require_account_insert on storage.objects as restrictive for insert to authenticated
with check (case when bucket_id = 'pinyin-lab-private' then
  (storage.foldername(name))[1] = auth.uid()::text and pinyin_lab.pl_storage_owner_active()
  else true end);
drop policy if exists pl_require_account_update on storage.objects;
create policy pl_require_account_update on storage.objects as restrictive for update to authenticated
using (true)
with check (case when bucket_id = 'pinyin-lab-private' then
  (storage.foldername(name))[1] = auth.uid()::text and pinyin_lab.pl_storage_owner_active()
  else true end);

-- Helper callable only by the owner of the two RPCs below. The API validates
-- JWTs. Require a recent password sign-in and a live session for this caller.
create or replace function pinyin_lab.pl_removal_caller()
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  claims jsonb := auth.jwt();
begin
  if caller is null or not exists (
    select 1 from auth.sessions s
    where s.user_id = caller and s.id::text = claims->>'session_id'
      and s.created_at >= now() - interval '5 minutes'
      and (s.not_after is null or s.not_after > now())
  ) or not exists (
    select 1 from jsonb_array_elements(claims->'amr') as entry
    where entry->>'method' = 'password'
      and (entry->>'timestamp')::bigint between extract(epoch from now()) - 300
                                              and extract(epoch from now()) + 30
  ) then
    raise exception 'Please verify your password again' using errcode = '42501';
  end if;
  return caller;
end;
$$;
revoke all on function pinyin_lab.pl_removal_caller() from public, anon, authenticated;

-- Return exact object names, including interrupted uploads, in bounded batches.
-- The app uses the Storage API with the caller's token to delete the bytes.
create or replace function pinyin_lab.pl_removal_files()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := pinyin_lab.pl_removal_caller();
begin
  if not exists (select 1 from storage.buckets where id = 'pinyin-lab-private' and not public) then
    raise exception 'Private bucket not configured';
  end if;
  return coalesce((
    select jsonb_agg(f.name order by f.name) from (
      select o.name from storage.objects o
      where o.bucket_id = 'pinyin-lab-private' and o.name like caller::text || '/%'
      order by o.name limit 100
    ) f
  ), '[]'::jsonb);
end;
$$;
revoke all on function pinyin_lab.pl_removal_files() from public, anon, authenticated;
grant execute on function pinyin_lab.pl_removal_files() to authenticated;

-- No user ID, email, or file path is accepted from the client.
create or replace function pinyin_lab.pl_delete_my_account()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := pinyin_lab.pl_removal_caller();
begin
  perform 1 from auth.users u where u.id = caller for update;
  if not found then raise exception 'Account not found'; end if;
  if exists (select 1 from storage.objects o
             where o.bucket_id = 'pinyin-lab-private' and o.name like caller::text || '/%') then
    raise exception 'Private backups remain. Retry deletion.';
  end if;
  -- The login, sessions, registry and progress are removed atomically.
  -- Explicit app deletes also cover installations predating the cascade keys.
  delete from pinyin_lab.pl_progress where user_id = caller;
  delete from pinyin_lab.pl_users where user_id = caller;
  delete from auth.users where id = caller;
  if not found then raise exception 'Could not delete account'; end if;
  return true;
end;
$$;
revoke all on function pinyin_lab.pl_delete_my_account() from public, anon, authenticated;
grant execute on function pinyin_lab.pl_delete_my_account() to authenticated;
notify pgrst, 'reload schema';
commit;
