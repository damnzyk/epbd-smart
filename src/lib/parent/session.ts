import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverEnv } from "@/lib/env";
import {
  PARENT_COOKIE,
  parentCookieOptions,
  signParentSession,
  verifyParentSession,
  type ParentSession,
} from "./session-token";

export async function getParentSession(): Promise<ParentSession | null> {
  const store = await cookies();
  return verifyParentSession(store.get(PARENT_COOKIE)?.value, serverEnv().SESSION_SECRET);
}

/** Use at the top of every parent page and action. Redirects home when the session is missing or expired. */
export async function requireParentSession(): Promise<ParentSession> {
  const session = await getParentSession();
  if (!session) redirect("/?sesi=tamat");
  return session;
}

/** Only callable from Server Actions or Route Handlers. */
export async function setParentSession(session: ParentSession): Promise<void> {
  const store = await cookies();
  store.set(PARENT_COOKIE, await signParentSession(session, serverEnv().SESSION_SECRET), parentCookieOptions);
}

export async function clearParentSession(): Promise<void> {
  const store = await cookies();
  store.delete(PARENT_COOKIE);
}
