-- E-PBD SMART: initial schema (Stage 1)
-- Pilot phase: fake data only. IC numbers are never stored in plain text,
-- only as HMAC-SHA256 hashes (pepper lives in the server environment) plus the last 4 digits.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Core reference tables
-- ---------------------------------------------------------------------------

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),          -- e.g. "2 Bestari"
  year smallint not null check (year between 2000 and 2100),
  -- Random, unguessable token used in the class QR link (/k/<token>). Contains no pupil data.
  qr_token text not null unique
    default encode(gen_random_bytes(18), 'hex')
    check (length(qr_token) >= 16),
  qr_rotated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (school_id, name, year)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{1,10}$'),  -- e.g. SJ
  name text not null
);

create type public.teacher_role as enum ('admin', 'guru');

create table public.teachers (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role public.teacher_role not null default 'guru',
  created_at timestamptz not null default now()
);

create table public.teacher_assignments (
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  primary key (teacher_id, class_id, subject_id)
);
create index teacher_assignments_class_subject_idx on public.teacher_assignments (class_id, subject_id);

-- ---------------------------------------------------------------------------
-- Pupils and guardians
-- ---------------------------------------------------------------------------

create table public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete restrict,
  name text not null check (length(trim(name)) > 0),
  ic_hash text not null unique check (ic_hash ~ '^[0-9a-f]{64}$'),
  ic_last4 char(4) not null check (ic_last4 ~ '^[0-9]{4}$'),
  created_at timestamptz not null default now()
);
create index students_class_idx on public.students (class_id);

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  relation text not null,                                     -- e.g. Ibu, Bapa, Penjaga
  ic_hash text not null check (ic_hash ~ '^[0-9a-f]{64}$'),
  ic_last4 char(4) not null check (ic_last4 ~ '^[0-9]{4}$'),
  -- Set by admin, e.g. for court orders. A blocked guardian cannot log in.
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (student_id, ic_hash)
);
create index guardians_student_idx on public.guardians (student_id);

-- ---------------------------------------------------------------------------
-- Curriculum: standards, rubrics, TP descriptors, home activity suggestions
-- ---------------------------------------------------------------------------

create table public.standards (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  code text not null,                                         -- e.g. "5.2"
  title text not null,
  unique (subject_id, code)
);

create table public.rubric_levels (
  standard_id uuid not null references public.standards (id) on delete cascade,
  tp smallint not null check (tp between 1 and 6),
  criterion text not null,
  primary key (standard_id, tp)
);

create table public.tp_descriptors (
  tp smallint primary key check (tp between 1 and 6),
  plain_text text not null,
  updated_at timestamptz not null default now()
);

create type public.tp_band as enum ('low', 'mid', 'high');   -- low: TP1-2, mid: TP3-4, high: TP5-6

create table public.activity_suggestions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  band public.tp_band not null,
  text text not null
);
create index activity_suggestions_subject_band_idx on public.activity_suggestions (subject_id, band);

-- ---------------------------------------------------------------------------
-- TP records
-- ---------------------------------------------------------------------------

create table public.tp_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  standard_id uuid not null references public.standards (id) on delete restrict,
  tp smallint not null check (tp between 1 and 6),
  note text check (note is null or length(note) <= 1000),
  teacher_id uuid references public.teachers (id) on delete set null,
  recorded_at timestamptz not null default now()
);
create index tp_records_student_subject_idx on public.tp_records (student_id, subject_id, recorded_at desc);
create index tp_records_recorded_at_idx on public.tp_records (recorded_at desc);

-- A record's standard must belong to the record's subject.
create function public.tp_records_check_standard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.standards s
    where s.id = new.standard_id and s.subject_id = new.subject_id
  ) then
    raise exception 'standard does not belong to subject';
  end if;
  return new;
end;
$$;

create trigger tp_records_check_standard
before insert or update on public.tp_records
for each row execute function public.tp_records_check_standard();

-- ---------------------------------------------------------------------------
-- Security support tables (server-side only, via service role)
-- ---------------------------------------------------------------------------

-- Parent login throttling. key is e.g. 'ic:<hash>' or 'ip:<hash of ip>' (never a raw IC number).
create table public.login_attempts (
  key text primary key,
  fails integer not null default 0 check (fails >= 0),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create type public.actor_type as enum ('admin', 'guru', 'ibu_bapa');

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_type public.actor_type not null,
  actor_id uuid,                                              -- teacher id, or guardian id for parents
  student_id uuid references public.students (id) on delete set null,
  action text not null,                                       -- e.g. 'view_student', 'record_tp'
  at timestamptz not null default now()
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_student_idx on public.audit_log (student_id);
