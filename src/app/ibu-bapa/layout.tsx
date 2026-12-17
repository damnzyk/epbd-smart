import type { Metadata } from "next";
import Link from "next/link";
import { parentLogout } from "@/lib/parent/actions";

export const metadata: Metadata = { title: "Rekod anak | E-PBD SMART", referrer: "same-origin" };

export default function ParentLayout({ children }: LayoutProps<"/ibu-bapa">) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Link href="/ibu-bapa" className="font-bold">
          E-PBD SMART
        </Link>
        <form action={parentLogout}>
          <button type="submit" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">
            Log keluar
          </button>
        </form>
      </header>
      <main className="flex flex-1 flex-col gap-5 p-4">{children}</main>
    </div>
  );
}
