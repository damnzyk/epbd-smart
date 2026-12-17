import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffLoginForm } from "./StaffLoginForm";

export const metadata: Metadata = { title: "Log masuk guru | E-PBD SMART" };

const NOTICES: Record<string, string> = {
  keluar: "Anda telah log keluar.",
  akaun: "Akaun ini belum didaftarkan sebagai guru. Hubungi pentadbir sekolah.",
};

async function Notice({ searchParams }: { searchParams: PageProps<"/log-masuk">["searchParams"] }) {
  const params = await searchParams;
  const key = params.keluar ? "keluar" : params.ralat === "akaun" ? "akaun" : null;
  return key ? <p className="rounded-lg bg-sky-50 px-3 py-2 text-sky-900">{NOTICES[key]}</p> : null;
}

export default function StaffLoginPage({ searchParams }: PageProps<"/log-masuk">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-5">
      <div>
        <h1 className="text-2xl font-bold">E-PBD SMART</h1>
        <p className="text-slate-600">Log masuk guru dan pentadbir</p>
      </div>
      <Suspense>
        <Notice searchParams={searchParams} />
      </Suspense>
      <StaffLoginForm />
      <p className="text-sm text-slate-500">Ibu bapa: sila imbas kod QR kelas, bukan halaman ini.</p>
    </main>
  );
}
