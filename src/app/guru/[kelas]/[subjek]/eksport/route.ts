import { NextResponse } from "next/server";
import { getStaff } from "@/lib/staff/auth";
import { buildCsvRows, getClassSubject, logStaffAction, toCsv } from "@/lib/staff/data";
import { createStaffClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: RouteContext<"/guru/[kelas]/[subjek]/eksport">) {
  const staff = await getStaff();
  if (!staff) return NextResponse.json({ error: "Sila log masuk." }, { status: 401 });
  const db = await createStaffClient();

  const { kelas, subjek } = await params;
  const cs = await getClassSubject(db, staff, kelas, subjek);
  if (!cs) return NextResponse.json({ error: "Tiada akses." }, { status: 403 });

  const csv = toCsv(await buildCsvRows(db, cs));
  await logStaffAction(db, staff, null, `export_csv:${cs.className}:${cs.subjectCode}`);

  const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const filename = `PBD_${cs.className.replace(/[^A-Za-z0-9]+/g, "_")}_${cs.subjectCode}_${today}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
