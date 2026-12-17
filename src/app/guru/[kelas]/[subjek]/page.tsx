import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { TpBadge } from "@/components/TpBadge";
import { formatDate } from "@/lib/format";
import { requireStaff } from "@/lib/staff/auth";
import { getClassSubject, getRoster, logStaffAction } from "@/lib/staff/data";

type Props = PageProps<"/guru/[kelas]/[subjek]">;

export default function RosterPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Roster params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Roster({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { kelas, subjek } = await params;
  const { disimpan } = await searchParams;
  const { staff, db } = await requireStaff();
  const cs = await getClassSubject(db, staff, kelas, subjek);
  if (!cs) notFound();

  const roster = await getRoster(db, cs);
  await logStaffAction(db, staff, null, `view_class:${cs.className}:${cs.subjectCode}`);
  const done = roster.filter((r) => r.recordedToday).length;

  return (
    <>
      <Link href="/guru" className="text-sm text-slate-600 underline">
        ← Tukar kelas
      </Link>
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{cs.className}</h1>
          <p className="text-slate-600">{cs.subjectName}</p>
        </div>
        <a
          href={`/guru/${cs.classId}/${cs.subjectCode}/eksport`}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
        >
          Eksport CSV
        </a>
      </div>
      {disimpan && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-900">Rekod disimpan.</p>}
      <p className="text-sm text-slate-600">
        Direkod hari ini: {done} / {roster.length} murid
      </p>
      {roster.length === 0 ? (
        <p className="text-slate-600">Tiada murid dalam kelas ini.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {roster.map((r) => (
            <li key={r.studentId}>
              <Link
                href={`/guru/${cs.classId}/${cs.subjectCode}/${r.studentId}`}
                className="flex items-center justify-between gap-3 p-4 active:bg-slate-50"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{r.name}</span>
                  <span className={`text-xs ${r.recordedToday ? "text-emerald-700" : "text-slate-500"}`}>
                    {r.recordedToday
                      ? "✓ Sudah direkod hari ini"
                      : r.lastAt
                        ? `Belum hari ini · terakhir ${formatDate(r.lastAt)}`
                        : "Belum pernah direkod"}
                  </span>
                </span>
                <TpBadge tp={r.lastTp} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
