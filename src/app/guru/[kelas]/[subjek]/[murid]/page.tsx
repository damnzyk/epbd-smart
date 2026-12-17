import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { TpBadge } from "@/components/TpBadge";
import { formatDate } from "@/lib/format";
import { requireStaff } from "@/lib/staff/auth";
import { getClassSubject, getStudentForm, logStaffAction } from "@/lib/staff/data";
import { TpForm } from "./TpForm";

type Props = PageProps<"/guru/[kelas]/[subjek]/[murid]">;

export default function RecordPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Record params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Record({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { kelas, subjek, murid } = await params;
  const { disimpan } = await searchParams;
  const { staff, db } = await requireStaff();
  const cs = await getClassSubject(db, staff, kelas, subjek);
  if (!cs) notFound();
  const form = await getStudentForm(db, cs, murid);
  if (!form || form.standards.length === 0) notFound();
  await logStaffAction(db, staff, form.studentId, `view_student:${cs.subjectCode}`);

  return (
    <>
      <Link href={`/guru/${cs.classId}/${cs.subjectCode}`} className="text-sm text-slate-600 underline">
        ← Senarai murid {cs.className}
      </Link>
      {disimpan && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">Rekod disimpan. Murid seterusnya:</p>
      )}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{form.name}</h1>
          <p className="text-slate-600">{cs.subjectName}</p>
        </div>
        {form.latest && (
          <div className="text-right">
            <TpBadge tp={form.latest.tp} />
            <p className="mt-1 text-xs text-slate-500">Terakhir {formatDate(form.latest.recordedAt)}</p>
          </div>
        )}
      </div>
      <TpForm
        key={form.studentId}
        classId={cs.classId}
        subjectCode={cs.subjectCode}
        studentId={form.studentId}
        standards={form.standards}
        defaultStandardId={form.latest?.standardId ?? form.standards[0].id}
      />
    </>
  );
}
