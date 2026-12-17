import "server-only";
import { redirect } from "next/navigation";
import { createStaffClient } from "@/lib/supabase/server";

export interface Staff {
  id: string;
  name: string;
  role: "admin" | "guru";
}

/** The logged-in teacher or admin, or null. Only accounts with a row in public.teachers count. */
export async function getStaff(): Promise<Staff | null> {
  const db = await createStaffClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data } = await db.from("teachers").select("id, name, role").eq("id", auth.user.id).maybeSingle();
  return data as Staff | null;
}

/** Use at the top of every staff page, action and route handler. */
export async function requireStaff(): Promise<{ staff: Staff; db: Awaited<ReturnType<typeof createStaffClient>> }> {
  const db = await createStaffClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) redirect("/log-masuk");
  const { data } = await db.from("teachers").select("id, name, role").eq("id", auth.user.id).maybeSingle();
  if (!data) redirect("/log-masuk?ralat=akaun");
  return { staff: data as Staff, db };
}
