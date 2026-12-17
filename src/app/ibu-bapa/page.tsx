import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { TpBadge } from "@/components/TpBadge";
import { formatDate } from "@/lib/format";
import { getDashboard, logParentView } from "@/lib/parent/data";
import { requireParentSession } from "@/lib/parent/session";

export default function ParentHome() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await requireParentSession();
  const data = await getDashboard(session.sid, session.since);
  await logParentView(session.gid, session.sid, "view_student");

  return (
    <>
      <section>
        <p className="text-sm text-slate-600">Rekod PBD untuk</p>
        <h1 className="text-2xl font-bold">{data.studentName}</h1>
        <p className="text-slate-700">Kelas {data.className}</p>
      </section>

      <section aria-labelledby="baharu" className="rounded-xl border border-sky-200 bg-sky-50 p-4">
        <h2 id="baharu" className="font-semibold text-sky-900">
          Rekod baharu sejak lawatan terakhir
        </h2>
        {data.newRecords.length === 0 ? (
          <p className="mt-1 text-sm text-sky-900">
            {session.since
              ? "Tiada rekod baharu."
              : "Ini lawatan pertama anda. Rekod baharu akan ditanda di sini pada lawatan akan datang."}
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {data.newRecords.map((r) => (
              <li key={r.id} className="flex justify-between gap-2">
                <Link href={`/ibu-bapa/${r.subjectCode}`} className="underline">
                  {r.subjectName}: TP{r.tp}
                </Link>
                <span className="text-sky-800">{formatDate(r.recordedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Mata pelajaran" className="flex flex-col gap-3">
        {data.cards.map((card) => (
          <Link
            key={card.code}
            href={`/ibu-bapa/${card.code}`}
            className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{card.name}</h2>
              <div className="flex items-center gap-2">
                {card.rose && (
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                    ▲ Naik
                  </span>
                )}
                <TpBadge tp={card.latestTp} />
              </div>
            </div>
            <p className="text-sm text-slate-700">{card.meaning ?? "Belum ada rekod."}</p>
            {card.latestAt && <p className="text-xs text-slate-500">Dikemas kini {formatDate(card.latestAt)}</p>}
          </Link>
        ))}
      </section>
    </>
  );
}
