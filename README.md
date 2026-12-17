# E-PBD SMART

Classroom-based assessment (PBD) viewer for Malaysian secondary schools. Teachers record TP1-TP6;
parents scan a class QR code and log in with IC numbers to see their own child only.

**Pilot phase: fake data only.** Never load real pupil or guardian data until the school
administration and the PPD ICT Unit approve it. See `SPEC.md` (project files) for the full spec.

- UI text: Bahasa Melayu. Code, file names and comments: English.
- Stack: Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres, Auth, RLS, region ap-southeast-1), Vercel.

## Build stages

1. Project, Supabase schema, RLS and seed  ← this commit
2. Parent flow (QR, login, session, lockout) and parent screens
3. Teacher screens and CSV export
4. Admin screens, class QR and audit log
5. Acceptance tests, deploy to Vercel

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the secrets; never commit or share this file
npm run db:push              # apply supabase/migrations to the Supabase project
npm run db:seed -- --reset   # WIPES app tables, loads fake pilot data, creates 2 fake staff accounts
npm run db:check             # verify RLS with the public key
npm run dev
```

## Security model (Stage 1)

- RLS is enabled on every table. The `anon` role has no table privileges at all.
- Parents never query Supabase directly. Their data is fetched by server code with the
  service role and filtered by the `student_id` in a signed parent session (Stage 2).
- Teachers see pupils only in classes they are assigned to, and can only write TP records
  for their assigned class + subject pairs. Admins manage everything.
- IC numbers are stored only as HMAC-SHA256 hashes (`IC_PEPPER`) plus the last 4 digits.
  `ic_hash` columns are not readable by any logged-in user.
- `login_attempts` is server-only; `audit_log` is append-only for staff and readable by admins.

## Layout

| Path | Purpose |
|---|---|
| `supabase/migrations/` | Schema and RLS SQL |
| `scripts/seed/data.ts` | Fake pilot data from the spec |
| `scripts/seed.ts` | Creates fake staff auth users and seeds the database |
| `scripts/check-rls.ts` | Live RLS checks using the publishable key |
| `src/lib/ic.ts` | IC normalisation and hashing |
| `src/lib/supabase/` | Staff (RLS) and service-role clients, server-only |
