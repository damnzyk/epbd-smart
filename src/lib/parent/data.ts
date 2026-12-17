import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";

/**
 * Parent data access. Every function takes the student id from the verified session,
 * never from the request, so a parent can only ever load their own child's data.
 */

export type Band = "low" | "mid" | "high";
export const bandForTp = (tp: number): Band => (tp <= 2 ? "low" : tp <= 4 ? "mid" : "high");

export interface SubjectCard {
  code: string;
  name: string;
  latestTp: number | null;
  latestAt: string | null;
  rose: boolean;
  meaning: string | null;
}

export interface NewRecord {
  id: string;
  subjectCode: string;
  subjectName: string;
  tp: number;
  recordedAt: string;
}

export interface Dashboard {
  studentName: string;
  className: string;
  cards: SubjectCard[];
  newRecords: NewRecord[];
}

interface RecordRow {
  id: string;
  subject_id: string;
  standard_id: string;
  tp: number;
  note: string | null;
  recorded_at: string;
}

async function loadBase(studentId: string) {
  const db = createServiceClient();
  const [student, subjects, records, descriptors] = await Promise.all([
    db.from("students").select("name, classes(name)").eq("id", studentId).single(),
    db.from("subjects").select("id, code, name").order("code"),
    db
      .from("tp_records")
      .select("id, subject_id, standard_id, tp, note, recorded_at")
      .eq("student_id", studentId)
      .order("recorded_at", { ascending: true }),
    db.from("tp_descriptors").select("tp, plain_text"),
  ]);
  for (const res of [student, subjects, records, descriptors]) {
    if (res.error) throw new Error("Failed to load parent data");
  }
  const meaning = new Map(descriptors.data!.map((d) => [d.tp, d.plain_text]));
  const cls = student.data!.classes as unknown as { name: string } | null;
  return {
    db,
    studentName: student.data!.name,
    className: cls?.name ?? "",
    subjects: subjects.data!,
    records: records.data! as RecordRow[],
    meaning,
  };
}

export async function getDashboard(studentId: string, since: string | null): Promise<Dashboard> {
  const base = await loadBase(studentId);
  const sinceTime = since ? Date.parse(since) : null;

  const cards = base.subjects.map((subject) => {
    const rows = base.records.filter((r) => r.subject_id === subject.id);
    const latest = rows.at(-1);
    const previous = rows.at(-2);
    return {
      code: subject.code,
      name: subject.name,
      latestTp: latest?.tp ?? null,
      latestAt: latest?.recorded_at ?? null,
      rose: !!latest && !!previous && latest.tp > previous.tp,
      meaning: latest ? (base.meaning.get(latest.tp) ?? null) : null,
    };
  });

  const subjectById = new Map(base.subjects.map((s) => [s.id, s]));
  const newRecords =
    sinceTime === null
      ? []
      : base.records
          .filter((r) => Date.parse(r.recorded_at) > sinceTime)
          .reverse()
          .map((r) => ({
            id: r.id,
            subjectCode: subjectById.get(r.subject_id)?.code ?? "",
            subjectName: subjectById.get(r.subject_id)?.name ?? "",
            tp: r.tp,
            recordedAt: r.recorded_at,
          }));

  return { studentName: base.studentName, className: base.className, cards, newRecords };
}

export interface SubjectDetail {
  studentName: string;
  subjectName: string;
  subjectCode: string;
  latestTp: number | null;
  meaning: string | null;
  standard: { code: string; title: string } | null;
  nextCriterion: { tp: number; text: string } | null;
  history: { recordedAt: string; tp: number }[];
  notes: { recordedAt: string; tp: number; note: string }[];
  suggestions: string[];
}

export async function getSubjectDetail(studentId: string, subjectCode: string): Promise<SubjectDetail | null> {
  const base = await loadBase(studentId);
  const subject = base.subjects.find((s) => s.code === subjectCode);
  if (!subject) return null;

  const rows = base.records.filter((r) => r.subject_id === subject.id);
  const latest = rows.at(-1) ?? null;

  let standard: SubjectDetail["standard"] = null;
  let nextCriterion: SubjectDetail["nextCriterion"] = null;
  if (latest) {
    const [std, next] = await Promise.all([
      base.db.from("standards").select("code, title").eq("id", latest.standard_id).single(),
      latest.tp < 6
        ? base.db
            .from("rubric_levels")
            .select("tp, criterion")
            .eq("standard_id", latest.standard_id)
            .eq("tp", latest.tp + 1)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (std.error || next.error) throw new Error("Failed to load subject detail");
    standard = std.data;
    nextCriterion = next.data ? { tp: next.data.tp, text: next.data.criterion } : null;
  }

  const band = bandForTp(latest?.tp ?? 1);
  const suggestions = await base.db
    .from("activity_suggestions")
    .select("text")
    .eq("subject_id", subject.id)
    .eq("band", band);
  if (suggestions.error) throw new Error("Failed to load suggestions");

  return {
    studentName: base.studentName,
    subjectName: subject.name,
    subjectCode: subject.code,
    latestTp: latest?.tp ?? null,
    meaning: latest ? (base.meaning.get(latest.tp) ?? null) : null,
    standard,
    nextCriterion,
    history: rows.map((r) => ({ recordedAt: r.recorded_at, tp: r.tp })),
    notes: rows
      .filter((r) => r.note)
      .reverse()
      .map((r) => ({ recordedAt: r.recorded_at, tp: r.tp, note: r.note! })),
    suggestions: suggestions.data.map((s) => s.text),
  };
}

/** Records that a parent opened their child's record (SPEC: audit every view). */
export async function logParentView(guardianId: string, studentId: string, action: string): Promise<void> {
  const { error } = await createServiceClient()
    .from("audit_log")
    .insert({ actor_type: "ibu_bapa", actor_id: guardianId, student_id: studentId, action });
  if (error) throw new Error("Audit log write failed");
}
