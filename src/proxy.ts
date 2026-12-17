import { NextResponse, type NextRequest } from "next/server";
import {
  IDLE_TIMEOUT_SECONDS,
  PARENT_COOKIE,
  nowSeconds,
  parentCookieOptions,
  signParentSession,
  verifyParentSession,
} from "@/lib/parent/session-token";

/**
 * Sliding 30-minute idle timeout for parent sessions: every visit to a parent page
 * re-signs the cookie with a fresh expiry. Invalid or expired sessions are left to
 * the page, which redirects to the home page.
 */
export async function proxy(request: NextRequest) {
  const secret = process.env.SESSION_SECRET ?? "";
  const session = await verifyParentSession(request.cookies.get(PARENT_COOKIE)?.value, secret);
  const response = NextResponse.next();
  if (session) {
    const refreshed = await signParentSession({ ...session, exp: nowSeconds() + IDLE_TIMEOUT_SECONDS }, secret);
    response.cookies.set(PARENT_COOKIE, refreshed, parentCookieOptions);
  }
  return response;
}

export const config = {
  matcher: "/ibu-bapa/:path*",
};
