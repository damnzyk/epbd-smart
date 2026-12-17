-- E-PBD SMART: Row Level Security (Stage 1)
--
-- Rules:
--  * RLS is enabled on every table.
--  * The anon role gets no access at all. Parents never talk to Supabase directly:
--    their data is fetched by server actions using the service role, filtered by the
--    student_id held in the signed parent session.
--  * Authenticated users must also have a row in public.teachers to see anything.
--  * Admins manage everything. Teachers (guru) only see pupils in classes they teach,
--    and only write TP records for the class + subject pairs assigned to them.
--  * IC hashes are never readable by anon or authenticated users (column privileges).

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so they can read teachers/assignments
-- without recursing through RLS). search_path is pinned for safety.
-- ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teachers t
    where t.id = (select auth.uid()) and t.role = 'admin'
  );
$$;

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teachers t where t.id = (select auth.uid())
  );
$$;

create function public.teaches_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teacher_assignments a
    where a.teacher_id = (select auth.uid()) and a.class_id = p_class_id
  );
$$;

create function public.teaches_student_subject(p_student_id uuid, p_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.students s
    join public.teacher_assignments a on a.class_id = s.class_id
    where s.id = p_student_id
      and a.subject_id = p_subject_id
      and a.teacher_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_staff() from public, anon;
revoke all on function public.teaches_class(uuid) from public, anon;
revoke all on function public.teaches_student_subject(uuid, uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.teaches_class(uuid) to authenticated;
grant execute on function public.teaches_student_subject(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere and remove all anon access
-- ---------------------------------------------------------------------------

alter table public.schools              enable row level security;
alter table public.classes              enable row level security;
alter table public.subjects             enable row level security;
alter table public.teachers             enable row level security;
alter table public.teacher_assignments  enable row level security;
alter table public.students             enable row level security;
alter table public.guardians            enable row level security;
alter table public.standards            enable row level security;
alter table public.rubric_levels        enable row level security;
alter table public.tp_descriptors       enable row level security;
alter table public.activity_suggestions enable row level security;
alter table public.tp_records           enable row level security;
alter table public.login_attempts       enable row level security;
alter table public.audit_log            enable row level security;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- Server-only tables: no access for logged-in users either (service role bypasses RLS).
revoke all on public.login_attempts from authenticated;

-- IC hashes: authenticated users may read every column except ic_hash.
-- Inserts/updates of pupils and guardians are done by admin server actions with the
-- service role, because hashing needs the server-side pepper.
revoke select, insert, update on public.students from authenticated;
grant select (id, class_id, name, ic_last4, created_at) on public.students to authenticated;
grant update (class_id, name) on public.students to authenticated;

revoke select, insert, update on public.guardians from authenticated;
grant select (id, student_id, relation, ic_last4, blocked, created_at) on public.guardians to authenticated;
grant update (relation, blocked) on public.guardians to authenticated;

-- ---------------------------------------------------------------------------
-- Reference data: readable by all staff, writable by admin
-- ---------------------------------------------------------------------------

create policy "staff read schools" on public.schools
  for select to authenticated using ((select public.is_staff()));
create policy "admin write schools" on public.schools
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff read classes" on public.classes
  for select to authenticated using ((select public.is_staff()));
create policy "admin write classes" on public.classes
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff read subjects" on public.subjects
  for select to authenticated using ((select public.is_staff()));
create policy "admin write subjects" on public.subjects
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff read standards" on public.standards
  for select to authenticated using ((select public.is_staff()));
create policy "admin write standards" on public.standards
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff read rubric_levels" on public.rubric_levels
  for select to authenticated using ((select public.is_staff()));
create policy "admin write rubric_levels" on public.rubric_levels
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff read tp_descriptors" on public.tp_descriptors
  for select to authenticated using ((select public.is_staff()));
create policy "admin write tp_descriptors" on public.tp_descriptors
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "staff read activity_suggestions" on public.activity_suggestions
  for select to authenticated using ((select public.is_staff()));
create policy "admin write activity_suggestions" on public.activity_suggestions
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Teachers and assignments
-- ---------------------------------------------------------------------------

create policy "read own teacher row or admin" on public.teachers
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "admin write teachers" on public.teachers
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "read own assignments or admin" on public.teacher_assignments
  for select to authenticated
  using (teacher_id = (select auth.uid()) or (select public.is_admin()));
create policy "admin write assignments" on public.teacher_assignments
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Pupils and guardians
-- ---------------------------------------------------------------------------

create policy "teacher reads pupils in own classes" on public.students
  for select to authenticated
  using ((select public.is_admin()) or public.teaches_class(class_id));
create policy "admin updates pupils" on public.students
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes pupils" on public.students
  for delete to authenticated using ((select public.is_admin()));

-- Guardians: admin only. Teachers have no reason to see guardian records.
create policy "admin reads guardians" on public.guardians
  for select to authenticated using ((select public.is_admin()));
create policy "admin updates guardians" on public.guardians
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes guardians" on public.guardians
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- TP records
-- ---------------------------------------------------------------------------

create policy "read tp records for own classes" on public.tp_records
  for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.students s
      where s.id = tp_records.student_id and public.teaches_class(s.class_id)
    )
  );

create policy "teacher inserts tp for assigned class and subject" on public.tp_records
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and public.teaches_student_subject(student_id, subject_id)
  );

create policy "teacher updates own tp for assigned class and subject" on public.tp_records
  for update to authenticated
  using (teacher_id = (select auth.uid()) and public.teaches_student_subject(student_id, subject_id))
  with check (teacher_id = (select auth.uid()) and public.teaches_student_subject(student_id, subject_id));

create policy "teacher deletes own tp for assigned class and subject" on public.tp_records
  for delete to authenticated
  using (teacher_id = (select auth.uid()) and public.teaches_student_subject(student_id, subject_id));

create policy "admin manages tp records" on public.tp_records
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Audit log: staff append their own entries, admin reads. No updates or deletes.
-- Parent views are logged by the server with the service role.
-- ---------------------------------------------------------------------------

revoke update, delete on public.audit_log from authenticated;

create policy "staff append own audit entries" on public.audit_log
  for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and actor_type = (case when (select public.is_admin()) then 'admin' else 'guru' end)::public.actor_type
    and (select public.is_staff())
  );

create policy "admin reads audit log" on public.audit_log
  for select to authenticated using ((select public.is_admin()));
