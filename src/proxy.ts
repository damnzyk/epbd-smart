import { NextResponse, type NextRequest } from "next/server";
import { refreshStaffSession } from "@/lib/supabase/proxy";
import {
  IDLE_TIMEOUT_SECONDS,
  PARENT_COOKIE,
  nowSeconds,
  parentCookieOptions,
  signParentSession,
  verifyParentSession,
} from "@/lib/parent/session-token";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Staff pages: keep the Supabase Auth session fresh.
  if (path.startsWith("/guru") || path.startsWith("/log-masuk")) {
    return refreshStaffSession(request);
  }

  // Parent pages: sliding 30-minute idle timeout. Every visit re-signs the cookie with a
  // fresh expiry. Invalid or expired sessions are left to the page, which redirects home.
  const response = NextResponse.next();
  const secret = process.env.SESSION_SECRET ?? "";
  const session = await verifyParentSession(request.cookies.get(PARENT_COOKIE)?.value, secret);
  if (session) {
    const refreshed = await signParentSession({ ...session, exp: nowSeconds() + IDLE_TIMEOUT_SECONDS }, secret);
    response.cookies.set(PARENT_COOKIE, refreshed, parentCookieOptions);
  }
  return response;
}

export const config = {
  matcher: ["/ibu-bapa/:path*", "/guru/:path*", "/log-masuk"],
};
