import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { notFound } from "next/navigation";
import { TpBadge } from "@/components/TpBadge";
import { formatDate, formatMonth } from "@/lib/format";
import { getSubjectDetail, logParentView } from "@/lib/parent/data";
import { requireParentSession } from "@/lib/parent/session";
import { TpChart } from "./TpChart";

export default function SubjectPage({ params }: PageProps<"/ibu-bapa/[subjek]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Subject params={params} />
    </Suspense>
  );
}

async function Subject({ params }: { params: PageProps<"/ibu-bapa/[subjek]">["params"] }) {
  const session = await requireParentSession();
  const { subjek } = await params;
  if (!/^[A-Z0-9]{1,10}$/.test(subjek)) notFound();

  // The student id comes only from the signed session, never from the URL.
  const detail = await getSubjectDetail(session.sid, subjek);
  if (!detail) notFound();
  await logParentView(session.gid, session.sid, `view_subject:${detail.subjectCode}`);

  return (
    <>
      <Link href="/ibu-bapa" className="text-sm text-slate-600 underline">
        ← Kembali
      </Link>
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm text-slate-600">{detail.studentName}</p>
          <h1 className="text-2xl font-bold">{detail.subjectName}</h1>
          {detail.standard && (
            <p className="text-sm text-slate-600">
              Standard {detail.standard.code}: {detail.standard.title}
            </p>
          )}
        </div>
        <div className="flex items-center gap-4">
          <TpBadge tp={detail.latestTp} size="xl" />
          <p className="text-slate-800">{detail.meaning ?? "Belum ada rekod."}</p>
        </div>
      </section>

      {detail.history.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="mb-2 font-semibold">Perkembangan sepanjang tahun</h2>
          <TpChart points={detail.history.map((h) => ({ label: formatMonth(h.recordedAt), tp: h.tp }))} />
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Untuk naik ke tahap seterusnya</h2>
        {detail.nextCriterion ? (
          <p className="mt-1 text-slate-800">
            <span className="font-semibold">TP{detail.nextCriterion.tp}:</span> {detail.nextCriterion.text}
          </p>
        ) : (
          <p className="mt-1 text-slate-800">
            {detail.latestTp === 6 ? "Tahniah! Anak anda sudah mencapai tahap tertinggi." : "Belum ada rekod."}
          </p>
        )}
      </section>

      {detail.suggestions.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Cadangan aktiviti di rumah</h2>
          <ul className="mt-1 list-disc pl-5 text-slate-800">
            {detail.suggestions.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Ulasan guru</h2>
        {detail.notes.length === 0 ? (
          <p className="mt-1 text-slate-600">Tiada ulasan.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-3">
            {detail.notes.map((n) => (
              <li key={n.recordedAt} className="border-l-4 border-emerald-600 pl-3">
                <p className="text-xs text-slate-500">
                  {formatDate(n.recordedAt)} · TP{n.tp}
                </p>
                <p className="text-slate-800">{n.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
