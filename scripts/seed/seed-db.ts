import type { ClientBase } from "pg";
import { hashIc, icLast4, normalizeIc } from "../../src/lib/ic";
import {
  ACTIVITY_SUGGESTIONS,
  CLASS_YEAR,
  GURU_SUBJECTS,
  MAIN_CLASS,
  OTHER_CLASS,
  RECORD_DATES,
  SCHOOL_NAME,
  STAFF,
  STANDARDS,
  STUDENTS,
  SUBJECTS,
  TP_DESCRIPTORS,
  sampleNote,
  sampleTp,
} from "./data";

export interface SeedOptions {
  adminId: string;
  guruId: string;
  pepper: string;
}

/** App tables wiped before seeding. Pilot only: these hold fake data. */
const APP_TABLES = [
  "audit_log",
  "login_attempts",
  "tp_records",
  "activity_suggestions",
  "tp_descriptors",
  "rubric_levels",
  "standards",
  "guardians",
  "students",
  "teacher_assignments",
  "teachers",
  "subjects",
  "classes",
  "schools",
];

function icParts(raw: string, pepper: string) {
  const ic = normalizeIc(raw);
  if (!ic) throw new Error("Invalid IC number in seed data");
  return { hash: hashIc(ic, pepper), last4: icLast4(ic) };
}

/**
 * Resets all app tables and inserts the fake pilot data, in one transaction.
 * The caller must already have created the two auth users (adminId, guruId).
 */
export async function seedDatabase(db: ClientBase, opts: SeedOptions): Promise<void> {
  await db.query("begin");
  try {
    await db.query(`truncate ${APP_TABLES.map((t) => `public.${t}`).join(", ")} restart identity cascade`);

    const school = await db.query<{ id: string }>("insert into public.schools (name) values ($1) returning id", [
      SCHOOL_NAME,
    ]);
    const schoolId = school.rows[0].id;

    const classIds: Record<string, string> = {};
    for (const name of [MAIN_CLASS, OTHER_CLASS]) {
      const res = await db.query<{ id: string }>(
        "insert into public.classes (school_id, name, year) values ($1, $2, $3) returning id",
        [schoolId, name, CLASS_YEAR],
      );
      classIds[name] = res.rows[0].id;
    }

    const subjectIds: Record<string, string> = {};
    const standardIds: Record<string, string> = {};
    for (const subject of SUBJECTS) {
      const s = await db.query<{ id: string }>(
        "insert into public.subjects (code, name) values ($1, $2) returning id",
        [subject.code, subject.name],
      );
      subjectIds[subject.code] = s.rows[0].id;

      const std = STANDARDS[subject.code];
      const st = await db.query<{ id: string }>(
        "insert into public.standards (subject_id, code, title) values ($1, $2, $3) returning id",
        [subjectIds[subject.code], std.code, std.title],
      );
      standardIds[subject.code] = st.rows[0].id;

      for (let tp = 1; tp <= 6; tp++) {
        await db.query("insert into public.rubric_levels (standard_id, tp, criterion) values ($1, $2, $3)", [
          standardIds[subject.code],
          tp,
          std.rubric[tp - 1],
        ]);
      }

      for (const [band, texts] of Object.entries(ACTIVITY_SUGGESTIONS[subject.code])) {
        for (const text of texts) {
          await db.query("insert into public.activity_suggestions (subject_id, band, text) values ($1, $2, $3)", [
            subjectIds[subject.code],
            band,
            text,
          ]);
        }
      }
    }

    for (const [tp, text] of Object.entries(TP_DESCRIPTORS)) {
      await db.query("insert into public.tp_descriptors (tp, plain_text) values ($1, $2)", [Number(tp), text]);
    }

    await db.query("insert into public.teachers (id, name, role) values ($1, $2, $3), ($4, $5, $6)", [
      opts.adminId,
      STAFF.admin.name,
      STAFF.admin.role,
      opts.guruId,
      STAFF.guru.name,
      STAFF.guru.role,
    ]);
    for (const code of GURU_SUBJECTS) {
      await db.query("insert into public.teacher_assignments (teacher_id, class_id, subject_id) values ($1, $2, $3)", [
        opts.guruId,
        classIds[MAIN_CLASS],
        subjectIds[code],
      ]);
    }

    for (const [index, student] of STUDENTS.entries()) {
      const child = icParts(student.ic, opts.pepper);
      const guardian = icParts(student.guardianIc, opts.pepper);

      const s = await db.query<{ id: string }>(
        "insert into public.students (class_id, name, ic_hash, ic_last4) values ($1, $2, $3, $4) returning id",
        [classIds[MAIN_CLASS], student.name, child.hash, child.last4],
      );
      const studentId = s.rows[0].id;

      await db.query("insert into public.guardians (student_id, relation, ic_hash, ic_last4) values ($1, $2, $3, $4)", [
        studentId,
        student.relation,
        guardian.hash,
        guardian.last4,
      ]);

      for (const subject of SUBJECTS) {
        for (const [dateIndex, recordedAt] of RECORD_DATES.entries()) {
          const tp = sampleTp(index, subject.code, dateIndex);
          await db.query(
            `insert into public.tp_records (student_id, subject_id, standard_id, tp, note, teacher_id, recorded_at)
             values ($1, $2, $3, $4, $5, $6, $7)`,
            [
              studentId,
              subjectIds[subject.code],
              standardIds[subject.code],
              tp,
              sampleNote(tp, dateIndex),
              opts.guruId,
              recordedAt,
            ],
          );
        }
      }
    }

    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}
