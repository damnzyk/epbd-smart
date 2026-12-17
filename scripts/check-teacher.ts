/**
 * Checks the teacher flow (acceptance tests 4, 6 and 8) against the Supabase project in
 * .env.local, logging in as the FAKE teacher guru@contoh.test with the public key, so
 * Row Level Security applies exactly as in the app.
 *
 * Usage: npm run check:teacher   (after db:push and db:seed)
 * Adds one temporary TP record and deletes it at the end.
 */
import { config } from "dotenv";
import { randomUUID } from "node:crypto";

config({ path: ".env.local", quiet: true });

async function main() {
  const { createClient } = await import("@supabase/supabase-js");
  const staffData = await import("../src/lib/staff/data");
  const { attemptParentLogin, throttleKeys } = await import("../src/lib/parent/auth");
  const { getDashboard } = await import("../src/lib/parent/data");
  const { createServiceClient } = await import("../src/lib/supabase/admin");
  const { STAFF, STUDENTS, MAIN_CLASS, OTHER_CLASS } = await import("./seed/data");

  let failures = 0;
  const check = (name: string, ok: boolean) => {
    console.log(`${ok ? "LULUS" : "GAGAL"}  ${name}`);
    if (!ok) failures++;
  };

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const login = await db.auth.signInWithPassword({
    email: STAFF.guru.email,
    password: process.env.SEED_GURU_PASSWORD ?? "",
  });
  if (login.error) throw new Error(`Guru login failed: ${login.error.message}`);
  const { data: teacher } = await db.from("teachers").select("id, name, role").eq("id", login.data.user.id).single();
  const staff = teacher as { id: string; name: string; role: "guru" | "admin" };

  const service = createServiceClient();
  const { data: classes } = await service.from("classes").select("id, name, qr_token");
  const mainClass = classes!.find((c) => c.name === MAIN_CLASS)!;
  const otherClass = classes!.find((c) => c.name === OTHER_CLASS)!;
  const [aisyah] = STUDENTS;
  const { data: aisyahRow } = await db.from("students").select("id").eq("name", aisyah.name).single();
  const aisyahId = aisyahRow!.id as string;

  const pairs = await staffData.listClassSubjects(db, staff);
  check(
    "guru hanya nampak 2 Bestari SJ dan BM",
    pairs.length === 2 && pairs.every((p) => p.className === MAIN_CLASS && ["SJ", "BM"].includes(p.subjectCode)),
  );

  // Acceptance 6: no recording outside the assignment.
  const mtStandard = await service
    .from("standards")
    .select("id, subjects!inner(code)")
    .eq("subjects.code", "MT")
    .single();
  const mt = await staffData.saveTpRecord(db, staff, {
    classId: mainClass.id,
    subjectCode: "MT",
    studentId: aisyahId,
    standardId: mtStandard.data!.id,
    tp: 3,
  });
  check("guru TIDAK boleh rekod MT (tidak ditugaskan) melalui app", !mt.ok);
  const { data: mtSubject } = await service.from("subjects").select("id").eq("code", "MT").single();
  const direct = await db.from("tp_records").insert({
    student_id: aisyahId,
    subject_id: mtSubject!.id,
    standard_id: mtStandard.data!.id,
    tp: 3,
    teacher_id: staff.id,
  });
  check("guru TIDAK boleh rekod MT terus ke pangkalan data (RLS)", direct.error !== null);
  check(
    "guru tiada akses ke kelas 2 Cemerlang",
    (await staffData.getClassSubject(db, staff, otherClass.id, "SJ")) === null,
  );

  // Acceptance 4: teacher records a new TP, parent sees it as new after refresh.
  const ip = `test-${randomUUID()}`;
  const keys = throttleKeys(ip, aisyah.ic);
  let recordId: string | null = null;
  try {
    const first = await attemptParentLogin({
      token: mainClass.qr_token,
      childIc: aisyah.ic,
      guardianIc: aisyah.guardianIc,
      ip,
    });
    check("ibu bapa Aisyah log masuk (lawatan sebelum rekod baharu)", first.ok);

    const cs = (await staffData.getClassSubject(db, staff, mainClass.id, "SJ"))!;
    const form = (await staffData.getStudentForm(db, cs, aisyahId))!;
    const saved = await staffData.saveTpRecord(db, staff, {
      classId: mainClass.id,
      subjectCode: "SJ",
      studentId: aisyahId,
      standardId: form.standards[0].id,
      tp: 6,
      note: "Ujian automatik guru",
    });
    check("guru boleh rekod TP6 SJ untuk Aisyah", saved.ok);
    if (saved.ok) recordId = saved.recordId;

    const roster = await staffData.getRoster(db, cs);
    check(
      "senarai murid tunjuk Aisyah sudah direkod hari ini dengan TP6",
      roster.some((r) => r.studentId === aisyahId && r.recordedToday && r.lastTp === 6),
    );

    const second = await attemptParentLogin({
      token: mainClass.qr_token,
      childIc: aisyah.ic,
      guardianIc: aisyah.guardianIc,
      ip,
    });
    if (!second.ok) throw new Error("Parent re-login failed");
    const dashboard = await getDashboard(second.session.sid, second.session.since);
    check(
      "ibu bapa nampak rekod baharu SJ TP6 dalam senarai 'Baharu'",
      dashboard.newRecords.some((r) => r.id === recordId && r.tp === 6),
    );
    check("kad Sejarah ibu bapa tunjuk TP6", dashboard.cards.find((c) => c.code === "SJ")?.latestTp === 6);

    // Acceptance 8: CSV matches the latest records.
    const rows = await staffData.buildCsvRows(db, cs);
    const csv = staffData.toCsv(rows);
    const aisyahRows = rows.filter((r) => r[1] === aisyah.name);
    check("CSV ada satu baris bagi setiap murid (6)", rows.length === 6);
    check(
      "CSV Aisyah guna rekod terkini (TP6, ulasan baharu)",
      aisyahRows[0]?.[5] === "6" && aisyahRows[0]?.[7] === "Ujian automatik guru",
    );
    const { data: latestAll } = await db
      .from("tp_records")
      .select("student_id, tp, recorded_at, students(name)")
      .eq("subject_id", cs.subjectId)
      .order("recorded_at", { ascending: false });
    const latestByName = new Map<string, number>();
    for (const r of latestAll ?? []) {
      const name = (r.students as unknown as { name: string }).name;
      if (!latestByName.has(name)) latestByName.set(name, r.tp);
    }
    check(
      "CSV sepadan dengan TP terkini setiap murid",
      rows.every((r) => latestByName.get(r[1]) === Number(r[5])),
    );
    check(
      "CSV mula dengan BOM dan tajuk templat PBD",
      csv.startsWith('\uFEFF"Bil","Nama","Kelas","Mata pelajaran","Standard","TP","Tarikh","Ulasan"'),
    );
  } finally {
    if (recordId) await db.from("tp_records").delete().eq("id", recordId);
    await service.rpc("login_clear", { p_keys: keys });
    await db.auth.signOut();
  }

  console.log(failures === 0 ? "\nSemua semakan guru lulus." : `\n${failures} semakan gagal.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error: unknown) => {
  console.error("Check failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
