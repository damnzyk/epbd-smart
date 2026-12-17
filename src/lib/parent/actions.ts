"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { attemptParentLogin, parentLoginSchema } from "./auth";
import { clearParentSession, setParentSession } from "./session";

export interface LoginState {
  error: string | null;
}

const MESSAGES = {
  invalid_qr: "QR ini tidak sah. Minta QR terbaharu daripada guru kelas.",
  no_match: "Maklumat tidak sepadan.",
  locked: "Terlalu banyak cubaan. Sila cuba lagi selepas 15 minit.",
  invalid_input: "Sila isi kedua-dua nombor kad pengenalan.",
} as const;

/** Client IP. On Vercel, x-real-ip / x-forwarded-for are set by the platform edge. */
async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export async function parentLogin(token: string, _prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = parentLoginSchema.safeParse({
    childIc: formData.get("childIc"),
    guardianIc: formData.get("guardianIc"),
  });
  if (!parsed.success) return { error: MESSAGES.invalid_input };

  let result;
  try {
    result = await attemptParentLogin({ token, ...parsed.data, ip: await clientIp() });
  } catch {
    // Never echo details: they could include query values.
    return { error: "Ralat sistem. Sila cuba sebentar lagi." };
  }
  if (!result.ok) return { error: MESSAGES[result.reason] };

  await setParentSession(result.session);
  redirect("/ibu-bapa");
}

export async function parentLogout(): Promise<void> {
  await clearParentSession();
  redirect("/?sesi=keluar");
}
