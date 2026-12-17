import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { findClassByToken } from "@/lib/parent/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log masuk ibu bapa | E-PBD SMART", referrer: "same-origin" };

export default function ClassQrPage({ params }: PageProps<"/k/[token]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-5">
      <h1 className="text-2xl font-bold">E-PBD SMART</h1>
      <Suspense fallback={<Loading />}>
        <ClassLogin params={params} />
      </Suspense>
    </main>
  );
}

async function ClassLogin({ params }: { params: PageProps<"/k/[token]">["params"] }) {
  const { token } = await params;
  const cls = await findClassByToken(token);

  return cls ? (
    <>
      <div>
        <p className="text-slate-600">Kelas</p>
        <p className="text-xl font-semibold">{cls.name}</p>
      </div>
      <p className="text-slate-700">
        Masukkan nombor kad pengenalan anak dan penjaga untuk melihat rekod Pentaksiran Bilik Darjah anak anda.
      </p>
      <LoginForm token={token} />
    </>
  ) : (
    <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">
      QR ini tidak sah. Minta QR terbaharu daripada guru kelas.
    </p>
  );
}
