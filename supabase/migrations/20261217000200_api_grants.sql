-- Newer Supabase projects no longer grant table privileges to the API roles
-- automatically on tables created in public. Grant them explicitly; Row Level
-- Security (enabled on every table in 20261217000100_rls.sql) still decides
-- which rows each user can see. anon keeps no access at all.

-- Server side (secret key): full access, RLS is bypassed by design.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Logged-in staff: table access, filtered by RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Future tables get the same defaults (anon stays revoked).
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- Re-apply the restrictions from 20261217000100_rls.sql that the grants above widened.
revoke all on public.login_attempts from authenticated;

revoke select, insert, update on public.students from authenticated;
grant select (id, class_id, name, ic_last4, created_at) on public.students to authenticated;
grant update (class_id, name) on public.students to authenticated;

revoke select, insert, update on public.guardians from authenticated;
grant select (id, student_id, relation, ic_last4, blocked, created_at) on public.guardians to authenticated;
grant update (relation, blocked) on public.guardians to authenticated;

revoke update, delete on public.audit_log from authenticated;
