/**
 * FAKE pilot data from SPEC.md. Every name and IC number here is made up.
 * Never add real pupil or guardian data to this file.
 */

export const SCHOOL_NAME = "SMK Contoh (Data Rekaan)";
export const CLASS_YEAR = 2026;
export const MAIN_CLASS = "2 Bestari";
/** Second class with no assignments, used to check that teachers cannot touch other classes. */
export const OTHER_CLASS = "2 Cemerlang";

export const SUBJECTS = [
  { code: "SJ", name: "Sejarah" },
  { code: "BM", name: "Bahasa Melayu" },
  { code: "BI", name: "Bahasa Inggeris" },
  { code: "MT", name: "Matematik" },
  { code: "SN", name: "Sains" },
] as const;

export type SubjectCode = (typeof SUBJECTS)[number]["code"];

export const STUDENTS = [
  { name: "Aisyah binti Rahman", ic: "120415-14-5021", guardianIc: "830512-14-8830", relation: "Ibu" },
  { name: "Daniel Wong Jun Hao", ic: "120902-10-5133", guardianIc: "800923-10-4417", relation: "Bapa" },
  { name: "Hafiz bin Kamal", ic: "120110-08-5377", guardianIc: "790214-08-2093", relation: "Bapa" },
  { name: "Kavitha a/p Raman", ic: "120623-07-5542", guardianIc: "820707-07-6158", relation: "Ibu" },
  { name: "Nurul Izzah binti Azmi", ic: "121130-01-5266", guardianIc: "850101-01-7704", relation: "Ibu" },
  { name: "Muhammad Irfan bin Zaki", ic: "120318-11-5089", guardianIc: "810330-11-3361", relation: "Bapa" },
] as const;

/** Fake staff accounts. Passwords come from .env.local, never from code. */
export const STAFF = {
  admin: { email: "admin@contoh.test", name: "Pentadbir Rekaan", role: "admin" as const },
  guru: { email: "guru@contoh.test", name: "Cikgu Rekaan", role: "guru" as const },
};

/** Subjects the fake teacher teaches in 2 Bestari. MT, BI and SN are deliberately left out. */
export const GURU_SUBJECTS: SubjectCode[] = ["SJ", "BM"];

/** Plain-language meaning of each TP, shown to parents. Sample text, editable by admin. */
export const TP_DESCRIPTORS: Record<number, string> = {
  1: "Anak anda tahu perkara asas dalam topik ini.",
  2: "Anak anda tahu dan faham perkara asas dalam topik ini.",
  3: "Anak anda tahu, faham dan boleh menggunakan pengetahuan itu.",
  4: "Anak anda boleh menggunakan pengetahuan dengan cara yang tersusun dan beradab.",
  5: "Anak anda boleh menggunakan pengetahuan dalam situasi baharu dengan baik dan konsisten.",
  6: "Anak anda menguasai topik ini dengan cemerlang dan boleh menjadi contoh kepada rakan.",
};

/** One sample standard per subject, with a sample rubric for TP1-TP6. */
export const STANDARDS: Record<
  SubjectCode,
  { code: string; title: string; rubric: [string, string, string, string, string, string] }
> = {
  SJ: {
    code: "5.2",
    title: "Sistem pemerintahan Kerajaan Alam Melayu",
    rubric: [
      "Menyatakan maksud sistem pemerintahan.",
      "Menerangkan struktur pemerintahan Kerajaan Alam Melayu.",
      "Menjelaskan peranan pembesar dalam sistem pemerintahan.",
      "Menghuraikan kepentingan sistem pemerintahan kepada kestabilan negeri.",
      "Membuat perbandingan sistem pemerintahan dahulu dengan sekarang.",
      "Menilai keberkesanan sistem pemerintahan dan mengaitkannya dengan nilai kenegaraan.",
    ],
  },
  BM: {
    code: "2.1",
    title: "Membaca dan memahami bahan prosa",
    rubric: [
      "Membaca petikan dengan sebutan yang betul.",
      "Menyatakan isi tersurat dalam petikan.",
      "Menerangkan isi tersurat dan tersirat dalam petikan.",
      "Menghuraikan idea utama dan idea sampingan dengan tepat.",
      "Merumuskan maklumat dan memberikan pandangan yang wajar.",
      "Menilai bahan bacaan secara kritis dan kreatif.",
    ],
  },
  BI: {
    code: "3.1",
    title: "Reading for main ideas and details",
    rubric: [
      "Recognises familiar words in a short text.",
      "Identifies some main ideas with support.",
      "Identifies main ideas in simple texts.",
      "Identifies main ideas and specific details in texts.",
      "Understands main ideas and details in longer texts with little support.",
      "Understands main ideas and details in a wide range of texts independently.",
    ],
  },
  MT: {
    code: "1.2",
    title: "Ungkapan algebra",
    rubric: [
      "Menyatakan pemboleh ubah dan pemalar.",
      "Membentuk ungkapan algebra mudah.",
      "Melaksanakan operasi tambah dan tolak ungkapan algebra.",
      "Melaksanakan operasi darab dan bahagi ungkapan algebra.",
      "Menyelesaikan masalah rutin melibatkan ungkapan algebra.",
      "Menyelesaikan masalah bukan rutin secara kreatif.",
    ],
  },
  SN: {
    code: "2.3",
    title: "Sel sebagai unit asas hidupan",
    rubric: [
      "Menyatakan maksud sel.",
      "Mengenal pasti struktur sel haiwan dan sel tumbuhan.",
      "Menerangkan fungsi struktur sel.",
      "Membandingkan sel haiwan dengan sel tumbuhan.",
      "Mengaplikasikan pengetahuan tentang sel dalam situasi baharu.",
      "Mereka cipta model sel dan menerangkan fungsinya secara kreatif.",
    ],
  },
};

export const ACTIVITY_SUGGESTIONS: Record<SubjectCode, Record<"low" | "mid" | "high", string[]>> = {
  SJ: {
    low: [
      "Tonton dokumentari pendek tentang Kesultanan Melayu Melaka bersama anak dan bincangkan.",
      "Minta anak terangkan maksud 'sultan' dan 'pembesar' dengan perkataan sendiri.",
    ],
    mid: [
      "Bantu anak lukis carta struktur pemerintahan Kerajaan Alam Melayu.",
      "Lawati muzium atau tapak sejarah berhampiran pada hujung minggu.",
    ],
    high: [
      "Ajak anak bandingkan sistem pemerintahan dahulu dengan sistem hari ini.",
      "Galakkan anak tulis karangan pendek tentang tokoh sejarah kegemaran.",
    ],
  },
  BM: {
    low: ["Baca buku cerita pendek bersama anak selama 15 minit setiap hari."],
    mid: ["Minta anak ceritakan semula isi akhbar atau cerpen yang dibaca."],
    high: ["Galakkan anak menulis ulasan buku dan kongsikan pendapatnya."],
  },
  BI: {
    low: ["Read a short English story together and point out familiar words."],
    mid: ["Ask your child to tell you the main idea of a short English article."],
    high: ["Encourage your child to read English news and summarise it for the family."],
  },
  MT: {
    low: ["Gunakan barang di dapur untuk berlatih membentuk ungkapan seperti 3a + 2."],
    mid: ["Beri anak 5 soalan ungkapan algebra setiap hari dan semak bersama."],
    high: ["Cabar anak menyelesaikan teka-teki matematik atau soalan KBAT."],
  },
  SN: {
    low: ["Tunjukkan gambar sel haiwan dan sel tumbuhan, minta anak namakan bahagiannya."],
    mid: ["Lakukan eksperimen mudah seperti melihat sel bawang dengan kanta pembesar."],
    high: ["Bantu anak membina model sel menggunakan bahan kitar semula."],
  },
};

/** Sample record dates (15th of March, June and September 2026, 10:00 Malaysia time). */
export const RECORD_DATES = ["2026-03-15T10:00:00+08:00", "2026-06-15T10:00:00+08:00", "2026-09-15T10:00:00+08:00"];

const STUDENT_BASE_TP = [3, 4, 2, 3, 5, 2];
const SUBJECT_OFFSET: Record<SubjectCode, number> = { SJ: 0, BM: 1, BI: -1, MT: 0, SN: 1 };

const clampTp = (tp: number) => Math.min(6, Math.max(1, tp));

/** Deterministic sample TP values that mostly rise over the year. */
export function sampleTp(studentIndex: number, subject: SubjectCode, dateIndex: number): number {
  const subjectIndex = SUBJECTS.findIndex((s) => s.code === subject);
  const steps = [0, (studentIndex + subjectIndex) % 2, 1 + ((studentIndex * subjectIndex) % 2)];
  return clampTp(STUDENT_BASE_TP[studentIndex] + SUBJECT_OFFSET[subject] + steps[dateIndex]);
}

export function sampleNote(tp: number, dateIndex: number): string | null {
  if (dateIndex === 0) return null;
  if (tp >= 5) return "Prestasi sangat baik. Teruskan usaha.";
  if (tp >= 3) return "Ada peningkatan. Perlu lebih latihan di rumah.";
  return "Perlu bimbingan tambahan dalam topik ini.";
}
