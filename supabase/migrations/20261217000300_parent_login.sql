-- E-PBD SMART: parent login support (Stage 2)

-- "New since last visit": updated each time a guardian logs in.
alter table public.guardians add column last_seen_at timestamptz;

-- ---------------------------------------------------------------------------
-- Login throttling. Keys look like 'ic:<hash>' or 'ip:<hash>' (never raw values).
-- 5 failures within 15 minutes lock the key for 15 minutes.
-- Server-only: callable by service_role, not by anon or authenticated users.
-- ---------------------------------------------------------------------------

create function public.login_is_locked(p_keys text[])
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

create function public.login_record_failure(p_keys text[])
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

create function public.login_clear(p_keys text[])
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
