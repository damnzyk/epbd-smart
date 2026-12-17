/**
 * Checks the Row Level Security rules against the live Supabase project,
 * using only the public (publishable) key, as a browser would.
 *
 * Usage: npm run db:check   (run after db:push and db:seed)
 */
import { config } from "dotenv";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { STAFF } from "./seed/data";

config({ path: ".env.local", quiet: true });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
}

const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const publishableKey = requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const newClient = () => createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });

let failures = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "LULUS" : "GAGAL"}  ${name}`);
  if (!ok) failures++;
}

async function countRows(client: SupabaseClient, table: string, columns = "id"): Promise<number | null> {
  const { data, error } = await client.from(table).select(columns);
  return error ? null : data.length;
}

async function main() {
  // 1. Anonymous visitors (e.g. parents' browsers) can read nothing.
  const anon = newClient();
  for (const table of ["students", "guardians", "tp_records", "classes", "teachers", "audit_log", "login_attempts"]) {
    const n = await countRows(anon, table, "*");
    check(`anon tidak boleh baca ${table}`, n === null || n === 0);
  }

  // 2. Teacher view.
  const guru = newClient();
  const login = await guru.auth.signInWithPassword({
    email: STAFF.guru.email,
    password: requireEnv("SEED_GURU_PASSWORD"),
  });
  if (login.error) throw new Error(`Guru login failed: ${login.error.message}`);
  const guruId = login.data.user.id;

  check("guru nampak 6 murid kelas 2 Bestari", (await countRows(guru, "students", "id, name, ic_last4")) === 6);
  check("guru tidak boleh baca ic_hash murid", (await guru.from("students").select("ic_hash")).error !== null);
  check("guru tidak nampak rekod penjaga", (await countRows(guru, "guardians")) === 0);
  check("guru tidak boleh baca login_attempts", (await countRows(guru, "login_attempts", "key")) === null);

  const { data: subjects } = await guru.from("subjects").select("id, code, standards(id)");
  const { data: students } = await guru.from("students").select("id").limit(1);
  const subject = (code: string) => subjects?.find((s) => s.code === code);
  const sj = subject("SJ");
  const mt = subject("MT");
  const studentId = students?.[0]?.id;
  if (!sj || !mt || !studentId) throw new Error("Seed data missing: run npm run db:seed -- --reset first");

  const record = (s: NonNullable<typeof sj>, teacherId: string) => ({
    student_id: studentId,
    subject_id: s.id,
    standard_id: s.standards[0].id,
    tp: 4,
    note: "Ujian automatik RLS",
    teacher_id: teacherId,
  });

  const allowed = await guru.from("tp_records").insert(record(sj, guruId)).select("id").single();
  check("guru boleh rekod TP untuk SJ (ditugaskan)", !allowed.error);
  if (allowed.data) await guru.from("tp_records").delete().eq("id", allowed.data.id);

  const denied = await guru.from("tp_records").insert(record(mt, guruId));
  check("guru TIDAK boleh rekod TP untuk MT (tidak ditugaskan)", denied.error !== null);

  const { data: adminRow } = await guru.from("teachers").select("id").neq("id", guruId);
  check("guru tidak nampak akaun guru lain", (adminRow ?? []).length === 0);

  const escalate = await guru.from("teachers").update({ role: "admin" }).eq("id", guruId).select("id");
  check("guru tidak boleh jadikan diri admin", (escalate.data ?? []).length === 0);

  await guru.auth.signOut();

  console.log(failures === 0 ? "\nSemua semakan lulus." : `\n${failures} semakan gagal.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error: unknown) => {
  console.error("Check failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
