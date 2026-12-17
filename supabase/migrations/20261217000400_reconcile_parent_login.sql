-- E-PBD SMART: reconcile the parent login migration (Stage 2)
--
-- The pilot database recorded version 20261217000300 from a different, discarded Stage 2
-- draft ("parent_flow"), so 20261217000300_parent_login.sql was never applied there.
-- This migration is idempotent: it brings any database (fresh or the pilot one) to the
-- state described by 20261217000300_parent_login.sql.

alter table public.guardians add column if not exists last_seen_at timestamptz;

-- Functions from the discarded draft.
drop function if exists public.register_login_failure(text[], integer, integer);
drop function if exists public.is_login_locked(text[]);

create or replace function public.login_is_locked(p_keys text[])
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.login_attempts
    where key = any (p_keys) and locked_until is not null and locked_until > now()
  );
$$;

create or replace function public.login_record_failure(p_keys text[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  k text;
begin
  foreach k in array p_keys loop
    insert into public.login_attempts as la (key, fails, locked_until, updated_at)
    values (k, 1, null, now())
    on conflict (key) do update
    set fails = case
          -- Previous lock has expired, or the last failure is older than 15 minutes: start again.
          when (la.locked_until is not null and la.locked_until <= now())
            or la.updated_at < now() - interval '15 minutes' then 1
          -- Still locked: keep the count, do not extend the lock.
          when la.locked_until is not null then la.fails
          else la.fails + 1
        end,
        locked_until = case
          when la.locked_until is not null and la.locked_until > now() then la.locked_until
          when (la.locked_until is not null and la.locked_until <= now())
            or la.updated_at < now() - interval '15 minutes' then null
          when la.fails + 1 >= 5 then now() + interval '15 minutes'
          else null
        end,
        updated_at = now();
  end loop;
end;
$$;

create or replace function public.login_clear(p_keys text[])
returns void
language sql
set search_path = ''
as $$
  delete from public.login_attempts where key = any (p_keys);
$$;

revoke all on function public.login_is_locked(text[]) from public, anon, authenticated;
revoke all on function public.login_record_failure(text[]) from public, anon, authenticated;
revoke all on function public.login_clear(text[]) from public, anon, authenticated;
grant execute on function public.login_is_locked(text[]) to service_role;
grant execute on function public.login_record_failure(text[]) to service_role;
grant execute on function public.login_clear(text[]) to service_role;
