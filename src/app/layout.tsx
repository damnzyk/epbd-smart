import type { Metadata } from "next";
import { FakeDataBanner } from "@/components/FakeDataBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: "E-PBD SMART",
  description: "Semakan Pentaksiran Bilik Darjah untuk ibu bapa dan guru",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ms" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <FakeDataBanner />
        {children}
      </body>
    </html>
  );
}
