import "server-only";
import { z } from "zod";

/** Server-side environment, validated once. Never import from client components. */
const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  IC_PEPPER: z.string().min(32),
});

export const serverEnv = schema.parse(process.env);
