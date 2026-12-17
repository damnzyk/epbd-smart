import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

/**
 * Service-role client. Bypasses RLS, so use it ONLY in server code that has already
 * checked who is asking (e.g. parent server actions filtering by the session's student_id).
 */
export function createServiceClient() {
  return createClient(serverEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
