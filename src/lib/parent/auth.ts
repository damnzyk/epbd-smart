import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { serverEnv } from "@/lib/env";
import { hashIc, normalizeIc } from "@/lib/ic";
import { createServiceClient } from "@/lib/supabase/admin";
import { IDLE_TIMEOUT_SECONDS, nowSeconds, type ParentSession } from "./session-token";

/** Class QR tokens are 36 hex characters; accept 16-128 URL-safe characters to stay flexible. */
export const qrTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{16,128}$/);

export const parentLoginSchema = z.object({
  childIc: z.string().trim().min(1).max(20),
  guardianIc: z.string().trim().min(1).max(20),
});

export type ClassInfo = { id: string; name: string };

/** Looks up a class by its current QR token. Returns null for unknown or rotated tokens. */
export async function findClassByToken(token: string): Promise<ClassInfo | null> {
  if (!qrTokenSchema.safeParse(token).success) return null;
  const { data, error } = await createServiceClient()
    .from("classes")
    .select("id, name")
    .eq("qr_token", token)
    .maybeSingle();
  if (error) throw new Error("Class lookup failed");
  return data;
}

/** Throttle keys: one per IP and, when the child IC is well-formed, one per child IC. Hashed, never raw. */
export function throttleKeys(ip: string, childIc: string): string[] {
  const keys = [`ip:${createHmac("sha256", serverEnv().IC_PEPPER).update(`ip|${ip}`).digest("hex")}`];
  const child = normalizeIc(childIc);
  if (child) keys.push(`ic:${hashIc(child)}`);
  return keys;
}

export type LoginResult =
  | { ok: true; session: ParentSession }
  | { ok: false; reason: "invalid_qr" | "no_match" | "locked" };

/**
 * Checks a parent login. Pure business logic, no cookies, so it can be tested directly.
 * Error reasons are deliberately coarse: callers show generic messages only.
 */
export async function attemptParentLogin(input: {
  token: string;
  childIc: string;
  guardianIc: string;
  ip: string;
}): Promise<LoginResult> {
  const db = createServiceClient();
  const cls = await findClassByToken(input.token);
  if (!cls) return { ok: false, reason: "invalid_qr" };

  const child = normalizeIc(input.childIc);
  const guardian = normalizeIc(input.guardianIc);
  const childHash = child ? hashIc(child) : null;
  const keys = throttleKeys(input.ip, input.childIc);

  const locked = await db.rpc("login_is_locked", { p_keys: keys });
  if (locked.error) throw new Error("Lock check failed");
  if (locked.data === true) return { ok: false, reason: "locked" };

  const fail = async (): Promise<LoginResult> => {
    const res = await db.rpc("login_record_failure", { p_keys: keys });
    if (res.error) throw new Error("Failure recording failed");
    return { ok: false, reason: "no_match" };
  };

  if (!childHash || !guardian) return fail();

  const { data: student, error: studentError } = await db
    .from("students")
    .select("id")
    .eq("class_id", cls.id)
    .eq("ic_hash", childHash)
    .maybeSingle();
  if (studentError) throw new Error("Student lookup failed");
  if (!student) return fail();

  const { data: guardianRow, error: guardianError } = await db
    .from("guardians")
    .select("id, last_seen_at, blocked")
    .eq("student_id", student.id)
    .eq("ic_hash", hashIc(guardian))
    .maybeSingle();
  if (guardianError) throw new Error("Guardian lookup failed");
  if (!guardianRow || guardianRow.blocked) return fail();

  // Success: clear the child's counter (the IP counter is kept on purpose) and mark this visit.
  if (childHash) await db.rpc("login_clear", { p_keys: [`ic:${childHash}`] });
  await db.from("guardians").update({ last_seen_at: new Date().toISOString() }).eq("id", guardianRow.id);
  await db.from("audit_log").insert({
    actor_type: "ibu_bapa",
    actor_id: guardianRow.id,
    student_id: student.id,
    action: "parent_login",
  });

  return {
    ok: true,
    session: {
      sid: student.id,
      gid: guardianRow.id,
      since: guardianRow.last_seen_at,
      exp: nowSeconds() + IDLE_TIMEOUT_SECONDS,
    },
  };
}
