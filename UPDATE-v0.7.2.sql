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
