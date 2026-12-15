-- Pinyin Lab v0.7.1: run in an existing Supabase project.
-- Does not move, remove, or alter objects in public or auth.
-- Expose pinyin_lab in Data API settings, preserving existing exposed schemas.
begin;
create schema if not exists pinyin_lab;
revoke all on schema pinyin_lab from public, anon;
grant usage on schema pinyin_lab to authenticated;
-- Run in your own Supabase SQL Editor. No service-role key in the browser.
create table if not exists pinyin_lab.pl_progress (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 row_key text not null check (length(row_key) between 1 and 1024),
 kind text not null check (kind in ('card','review')),
 stamp bigint not null,
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 primary key (user_id,row_key)
);
alter table pinyin_lab.pl_progress enable row level security;
revoke all on pinyin_lab.pl_progress from public, anon, authenticated;
grant select, insert, update on pinyin_lab.pl_progress to authenticated;
drop policy if exists pl_select on pinyin_lab.pl_progress;
create policy pl_select on pinyin_lab.pl_progress for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists pl_insert on pinyin_lab.pl_progress;
create policy pl_insert on pinyin_lab.pl_progress for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists pl_update on pinyin_lab.pl_progress;
create policy pl_update on pinyin_lab.pl_progress for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create or replace function pinyin_lab.pl_merge_progress(items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 if jsonb_typeof(items) <> 'array' or jsonb_array_length(items)>200 then raise exception 'Invalid batch'; end if;
 insert into pinyin_lab.pl_progress(user_id,row_key,kind,stamp,payload)
 select auth.uid(),x.row_key,x.kind,x.stamp,x.payload from jsonb_to_recordset(items) as x(row_key text,kind text,stamp bigint,payload jsonb)
 on conflict (user_id,row_key) do update set stamp=excluded.stamp,payload=excluded.payload
 where pl_progress.kind='card' and excluded.kind='card' and excluded.stamp>pl_progress.stamp;
end; $$;
revoke all on function pinyin_lab.pl_merge_progress(jsonb) from public, anon, authenticated;
grant execute on function pinyin_lab.pl_merge_progress(jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
-- Pinyin Lab account registry. Run after v0.7.1 SUPABASE.sql.
-- Does not modify auth users, public tables or existing review data.
begin;
create table if not exists pinyin_lab.pl_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  first_recorded_at timestamptz not null default now()
);
alter table pinyin_lab.pl_users enable row level security;
revoke all on table pinyin_lab.pl_users from public, anon, authenticated;
-- Only the authenticated caller can register their own account; no client-supplied identity.
create or replace function pinyin_lab.pl_register_user() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mail text;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  select u.email into mail from auth.users u where u.id=uid;
  if mail is null then raise exception 'Email account required'; end if;
  insert into pinyin_lab.pl_users(user_id,email) values(uid,mail)
  on conflict (user_id) do update set email=excluded.email
  where pl_users.email is distinct from excluded.email;
end; $$;
revoke all on function pinyin_lab.pl_register_user() from public, anon, authenticated;
grant execute on function pinyin_lab.pl_register_user() to authenticated;
-- Backfill only accounts with existing Pinyin Lab progress.
insert into pinyin_lab.pl_users(user_id,email)
select distinct u.id,u.email from auth.users u
join pinyin_lab.pl_progress p on p.user_id=u.id
where u.email is not null
on conflict (user_id) do nothing;
commit;
notify pgrst, 'reload schema';
