"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createStaffClient } from "@/lib/supabase/server";
import { requireStaff } from "./auth";
import { saveTpRecord } from "./data";

export interface FormState {
  error: string | null;
}

const loginSchema = z.object({
  email: z.email().max(200),
  password: z.string().min(1).max(200),
});

export async function staffLogin(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "Sila isi e-mel dan kata laluan yang sah." };

  const db = await createStaffClient();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: "E-mel atau kata laluan salah." };

  const { data: teacher } = await db.from("teachers").select("id, role").eq("id", data.user.id).maybeSingle();
  if (!teacher) {
    await db.auth.signOut();
    return { error: "Akaun ini belum didaftarkan sebagai guru. Hubungi pentadbir sekolah." };
  }
  await db.from("audit_log").insert({ actor_type: teacher.role, actor_id: data.user.id, action: "staff_login" });
  redirect("/guru");
}

export async function staffLogout(): Promise<void> {
  const db = await createStaffClient();
  await db.auth.signOut();
  redirect("/log-masuk?keluar=1");
}

const recordSchema = z.object({
  classId: z.uuid(),
  subjectCode: z.string().regex(/^[A-Z0-9]{1,10}$/),
  studentId: z.uuid(),
  standardId: z.uuid(),
  tp: z.coerce.number().int().min(1).max(6),
  note: z.string().trim().max(1000).optional(),
});

export async function recordTp(_prev: FormState, formData: FormData): Promise<FormState> {
  const { staff, db } = await requireStaff();
  const parsed = recordSchema.safeParse({
    classId: formData.get("classId"),
    subjectCode: formData.get("subjectCode"),
    studentId: formData.get("studentId"),
    standardId: formData.get("standardId"),
    tp: formData.get("tp"),
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) return { error: "Sila pilih TP sebelum simpan." };

  const result = await saveTpRecord(db, staff, parsed.data);
  if (!result.ok) return { error: result.error };

  const base = `/guru/${parsed.data.classId}/${parsed.data.subjectCode}`;
  redirect(result.nextStudentId ? `${base}/${result.nextStudentId}?disimpan=1` : `${base}?disimpan=1`);
}
