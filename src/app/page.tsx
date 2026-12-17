import Link from "next/link";
import { Suspense } from "react";

const NOTICES: Record<string, string> = {
  tamat: "Sesi anda telah tamat. Sila imbas QR kelas sekali lagi untuk log masuk.",
  keluar: "Anda telah log keluar.",
};

async function Notice({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { sesi } = await searchParams;
  const notice = typeof sesi === "string" ? NOTICES[sesi] : undefined;
  return notice ? <p className="rounded-lg bg-sky-50 px-3 py-2 text-sky-900">{notice}</p> : null;
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-bold">E-PBD SMART</h1>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <p className="text-slate-700">
        Semakan Pentaksiran Bilik Darjah (PBD). Ibu bapa: imbas kod QR kelas yang diberikan oleh guru kelas untuk
        melihat perkembangan anak anda.
      </p>
      <p className="text-sm text-slate-500">Aplikasi ini dalam fasa rintis dan hanya menggunakan data rekaan.</p>
      <Link href="/log-masuk" className="text-sm text-slate-600 underline">
        Log masuk guru
      </Link>
    </main>
  );
}
