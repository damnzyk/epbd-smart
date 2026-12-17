import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Staff } from "./auth";

/**
 * Teacher data access. Every function takes the logged-in staff member's own Supabase
 * client, so Row Level Security decides what can be read or written. The extra checks
 * here only give friendlier errors; the database is the real gatekeeper.
 */

export interface ClassSubject {
  classId: string;
  className: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
}

/** Class + subject pairs the staff member may record for. Admins get every pair. */
export async function listClassSubjects(db: SupabaseClient, staff: Staff): Promise<ClassSubject[]> {
  if (staff.role === "admin") {
    const [classes, subjects] = await Promise.all([
      db.from("classes").select("id, name").order("name"),
      db.from("subjects").select("id, code, name").order("code"),
    ]);
    if (classes.error || subjects.error) throw new Error("Failed to load classes");
    return classes.data.flatMap((c) =>
      subjects.data.map((s) => ({
        classId: c.id,
        className: c.name,
        subjectId: s.id,
        subjectCode: s.code,
        subjectName: s.name,
      })),
    );
  }

  const { data, error } = await db
    .from("teacher_assignments")
    .select("class_id, subject_id, classes(name), subjects(code, name)")
    .eq("teacher_id", staff.id);
  if (error) throw new Error("Failed to load assignments");
  return data
    .map((a) => {
      const cls = a.classes as unknown as { name: string };
      const subject = a.subjects as unknown as { code: string; name: string };
      return {
        classId: a.class_id,
        className: cls.name,
        subjectId: a.subject_id,
        subjectCode: subject.code,
        subjectName: subject.name,
      };
    })
    .sort((a, b) => a.className.localeCompare(b.className) || a.subjectCode.localeCompare(b.subjectCode));
}

export async function getClassSubject(
  db: SupabaseClient,
  staff: Staff,
  classId: string,
  subjectCode: string,
): Promise<ClassSubject | null> {
  const pairs = await listClassSubjects(db, staff);
  return pairs.find((p) => p.classId === classId && p.subjectCode === subjectCode) ?? null;
}

/** Start of today in Malaysia time, as an ISO string. */
export function startOfTodayMyt(now = new Date()): string {
  const myt = new Date(now.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  return `${myt}T00:00:00+08:00`;
}

export interface RosterRow {
  studentId: string;
  name: string;
  lastTp: number | null;
  lastAt: string | null;
  recordedToday: boolean;
}

export async function getRoster(db: SupabaseClient, cs: ClassSubject): Promise<RosterRow[]> {
  const { data: students, error } = await db
    .from("students")
    .select("id, name")
    .eq("class_id", cs.classId)
    .order("name");
  if (error) throw new Error("Failed to load pupils");
  if (students.length === 0) return [];

  const { data: records, error: recError } = await db
    .from("tp_records")
    .select("student_id, tp, recorded_at")
    .eq("subject_id", cs.subjectId)
    .in(
      "student_id",
      students.map((s) => s.id),
    )
    .order("recorded_at", { ascending: false });
  if (recError) throw new Error("Failed to load records");

  const today = Date.parse(startOfTodayMyt());
  return students.map((s) => {
    const latest = records.find((r) => r.student_id === s.id);
    return {
      studentId: s.id,
      name: s.name,
      lastTp: latest?.tp ?? null,
      lastAt: latest?.recorded_at ?? null,
      recordedToday: !!latest && Date.parse(latest.recorded_at) >= today,
    };
  });
}

export interface StandardOption {
  id: string;
  code: string;
  title: string;
  rubric: { tp: number; criterion: string }[];
}

export interface StudentForm {
  studentId: string;
  name: string;
  standards: StandardOption[];
  latest: { tp: number; standardId: string; recordedAt: string; note: string | null } | null;
}

export async function getStudentForm(
  db: SupabaseClient,
  cs: ClassSubject,
  studentId: string,
): Promise<StudentForm | null> {
  const { data: student } = await db
    .from("students")
    .select("id, name")
    .eq("id", studentId)
    .eq("class_id", cs.classId)
    .maybeSingle();
  if (!student) return null;

  const [standards, latest] = await Promise.all([
    db
      .from("standards")
      .select("id, code, title, rubric_levels(tp, criterion)")
      .eq("subject_id", cs.subjectId)
      .order("code"),
    db
      .from("tp_records")
      .select("tp, standard_id, recorded_at, note")
      .eq("student_id", studentId)
      .eq("subject_id", cs.subjectId)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (standards.error || latest.error) throw new Error("Failed to load form");

  return {
    studentId: student.id,
    name: student.name,
    standards: standards.data.map((s) => ({
      id: s.id,
      code: s.code,
      title: s.title,
      rubric: [...(s.rubric_levels as { tp: number; criterion: string }[])].sort((a, b) => a.tp - b.tp),
    })),
    latest: latest.data
      ? {
          tp: latest.data.tp,
          standardId: latest.data.standard_id,
          recordedAt: latest.data.recorded_at,
          note: latest.data.note,
        }
      : null,
  };
}

export type SaveResult = { ok: true; recordId: string; nextStudentId: string | null } | { ok: false; error: string };

export async function saveTpRecord(
  db: SupabaseClient,
  staff: Staff,
  input: { classId: string; subjectCode: string; studentId: string; standardId: string; tp: number; note?: string },
): Promise<SaveResult> {
  const cs = await getClassSubject(db, staff, input.classId, input.subjectCode);
  if (!cs) return { ok: false, error: "Anda tidak ditugaskan untuk kelas dan mata pelajaran ini." };

  const form = await getStudentForm(db, cs, input.studentId);
  if (!form) return { ok: false, error: "Murid tidak dijumpai dalam kelas ini." };
  if (!form.standards.some((s) => s.id === input.standardId)) return { ok: false, error: "Standard tidak sah." };

  // RLS re-checks the assignment: a teacher can only insert for assigned class + subject.
  const { data, error } = await db
    .from("tp_records")
    .insert({
      student_id: input.studentId,
      subject_id: cs.subjectId,
      standard_id: input.standardId,
      tp: input.tp,
      note: input.note || null,
      teacher_id: staff.id,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Rekod tidak dapat disimpan. Sila cuba lagi." };

  await logStaffAction(db, staff, input.studentId, `record_tp:${cs.subjectCode}`);

  const roster = await getRoster(db, cs);
  const index = roster.findIndex((r) => r.studentId === input.studentId);
  const next = [...roster.slice(index + 1), ...roster.slice(0, index)].find((r) => !r.recordedToday);
  return { ok: true, recordId: data.id, nextStudentId: next?.studentId ?? null };
}

export async function logStaffAction(
  db: SupabaseClient,
  staff: Staff,
  studentId: string | null,
  action: string,
): Promise<void> {
  const { error } = await db
    .from("audit_log")
    .insert({ actor_type: staff.role, actor_id: staff.id, student_id: studentId, action });
  if (error) throw new Error("Audit log write failed");
}

// ---------------------------------------------------------------------------
// CSV export (PBD template)
// ---------------------------------------------------------------------------

export const CSV_HEADER = ["Bil", "Nama", "Kelas", "Mata pelajaran", "Standard", "TP", "Tarikh", "Ulasan"] as const;

const dateMyt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Kuala_Lumpur",
});

/** Latest record per pupil and standard. Pupils without records get one row with empty TP. */
export async function buildCsvRows(db: SupabaseClient, cs: ClassSubject): Promise<string[][]> {
  const [students, standards] = await Promise.all([
    db.from("students").select("id, name").eq("class_id", cs.classId).order("name"),
    db.from("standards").select("id, code, title").eq("subject_id", cs.subjectId).order("code"),
  ]);
  if (students.error || standards.error) throw new Error("Failed to load export data");

  const records = students.data.length
    ? await db
        .from("tp_records")
        .select("student_id, standard_id, tp, note, recorded_at")
        .eq("subject_id", cs.subjectId)
        .in(
          "student_id",
          students.data.map((s) => s.id),
        )
        .order("recorded_at", { ascending: false })
    : { data: [], error: null };
  if (records.error) throw new Error("Failed to load export records");

  const rows: string[][] = [];
  for (const student of students.data) {
    let any = false;
    for (const standard of standards.data) {
      const latest = records.data!.find((r) => r.student_id === student.id && r.standard_id === standard.id);
      if (!latest) continue;
      any = true;
      rows.push([
        "",
        student.name,
        cs.className,
        cs.subjectName,
        `${standard.code} ${standard.title}`,
        String(latest.tp),
        dateMyt.format(new Date(latest.recorded_at)),
        latest.note ?? "",
      ]);
    }
    if (!any) rows.push(["", student.name, cs.className, cs.subjectName, "", "", "", ""]);
  }
  rows.forEach((row, i) => (row[0] = String(i + 1)));
  return rows;
}

function csvCell(value: string): string {
  // Neutralise spreadsheet formulas, then quote.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** UTF-8 with BOM and CRLF, so Excel opens Malay text correctly. */
export function toCsv(rows: string[][]): string {
  const lines = [CSV_HEADER as readonly string[], ...rows].map((r) => r.map(csvCell).join(","));
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
