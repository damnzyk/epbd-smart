# E-PBD SMART

Classroom-based assessment (PBD) viewer for Malaysian secondary schools. Teachers record TP1-TP6;
parents scan a class QR code and log in with IC numbers to see their own child only.

**Pilot phase: fake data only.** Never load real pupil or guardian data until the school
administration and the PPD ICT Unit approve it. See `SPEC.md` (project files) for the full spec.

- UI text: Bahasa Melayu. Code, file names and comments: English.
- Stack: Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres, Auth, RLS, region ap-southeast-1), Vercel.

## Build stages

1. Project, Supabase schema, RLS and seed  ✓
2. Parent flow (QR, login, session, lockout) and parent screens  ✓
3. Teacher screens and CSV export  ✓
4. Admin screens, class QR and audit log
5. Acceptance tests, deploy to Vercel

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the secrets; never commit or share this file
npm run db:push              # apply supabase/migrations to the Supabase project
npm run db:seed -- --reset   # WIPES app tables, loads fake pilot data, creates 2 fake staff accounts
npm run db:check             # verify RLS with the public key
npm run check:parent         # verify parent login, lockout and data isolation
npm run check:teacher        # verify teacher recording, assignment limits and CSV export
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

## Parent flow (Stage 2)

- `/k/<token>`: class QR landing page. Unknown or rotated tokens show "QR ini tidak sah".
- Login is a Server Action (POST). Child IC + guardian IC are hashed and matched in that class only;
  blocked guardians fail with the same generic message.
- 5 failures lock for 15 minutes, counted per child IC and per IP (both stored as hashes).
- Session: signed httpOnly/Secure/SameSite=Lax cookie holding only `student_id` + `guardian_id`;
  30-minute idle timeout refreshed by `src/proxy.ts`. All parent data is loaded server-side by that id.
- Every login and record view is written to `audit_log`.

## Teacher flow (Stage 3)

- `/log-masuk`: Supabase Auth email + password. Only accounts with a `teachers` row get in.
- `/guru`: class + subject pairs assigned to the teacher (admins see every pair).
- `/guru/<class>/<subject>`: pupils with today's status and last TP; CSV export link.
- `/guru/<class>/<subject>/<pupil>`: TP1-TP6 rubric buttons, optional note, save, jumps to the next pupil.
- `/guru/<class>/<subject>/eksport`: CSV (UTF-8 BOM) in the PBD template, latest record per pupil and standard.
- All teacher reads/writes use the teacher's own Supabase session, so RLS enforces assignments.
  Staff logins, class views, pupil views, records and exports go to `audit_log`.

## Layout

| Path | Purpose |
|---|---|
| `supabase/migrations/` | Schema and RLS SQL |
| `scripts/seed/data.ts` | Fake pilot data from the spec |
| `scripts/seed.ts` | Creates fake staff auth users and seeds the database |
| `scripts/check-rls.ts` | Live RLS checks using the publishable key |
| `src/lib/ic.ts` | IC normalisation and hashing |
| `src/lib/supabase/` | Staff (RLS) and service-role clients, server-only |
| `src/lib/parent/` | Parent login, session, data access and actions |
| `scripts/check-parent.ts` | Parent flow checks (acceptance tests 1-3) |
| `src/lib/staff/` | Staff login, teacher data access, CSV export |
| `scripts/check-teacher.ts` | Teacher flow checks (acceptance tests 4, 6, 8) |
