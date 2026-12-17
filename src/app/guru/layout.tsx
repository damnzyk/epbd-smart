import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaff } from "@/lib/staff/auth";
import { staffLogout } from "@/lib/staff/actions";

export const metadata: Metadata = { title: "Guru | E-PBD SMART", referrer: "same-origin" };

async function StaffName() {
  const staff = await getStaff();
  return staff ? <span className="truncate text-sm text-slate-600">{staff.name}</span> : null;
}

export default function TeacherLayout({ children }: LayoutProps<"/guru">) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <Link href="/guru" className="font-bold">
          E-PBD SMART
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <Suspense>
            <StaffName />
          </Suspense>
          <form action={staffLogout}>
            <button type="submit" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
              Log keluar
            </button>
          </form>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-4 p-4">{children}</main>
    </div>
  );
}
