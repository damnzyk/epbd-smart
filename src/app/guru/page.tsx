import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { requireStaff } from "@/lib/staff/auth";
import { listClassSubjects } from "@/lib/staff/data";

export default function TeacherHome() {
  return (
    <Suspense fallback={<Loading />}>
      <ClassSubjectList />
    </Suspense>
  );
}

async function ClassSubjectList() {
  const { staff, db } = await requireStaff();
  const pairs = await listClassSubjects(db, staff);

  return (
    <>
      <h1 className="text-xl font-bold">Pilih kelas dan mata pelajaran</h1>
      {pairs.length === 0 ? (
        <p className="text-slate-600">Tiada kelas ditugaskan kepada anda. Hubungi pentadbir sekolah.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pairs.map((p) => (
            <li key={`${p.classId}-${p.subjectCode}`}>
              <Link
                href={`/guru/${p.classId}/${p.subjectCode}`}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
              >
                <span>
                  <span className="block text-lg font-semibold">{p.className}</span>
                  <span className="text-slate-600">{p.subjectName}</span>
                </span>
                <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-sm">{p.subjectCode}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
