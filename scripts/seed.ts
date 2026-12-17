/**
 * Seeds the Supabase project with the FAKE pilot data from SPEC.md.
 *
 * Usage: npm run db:seed -- --reset
 *
 * WARNING: wipes every app table first. Pilot only (fake data).
 * Reads secrets from .env.local; never prints them.
 */
import { config } from "dotenv";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import { STAFF } from "./seed/data";
import { seedDatabase } from "./seed/seed-db";

config({ path: ".env.local", quiet: true });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env.local`);
  return value;
}

type Admin = ReturnType<typeof createClient>["auth"]["admin"];

/** Create the auth user, or reset its password if it already exists. Returns the user id. */
async function ensureAuthUser(admin: Admin, email: string, password: string): Promise<string> {
  const created = await admin.createUser({ email, password, email_confirm: true });
  if (!created.error) return created.data.user.id;

  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const existing = data.users.find((u) => u.email === email);
    if (existing) {
      const updated = await admin.updateUserById(existing.id, { password, email_confirm: true });
      if (updated.error) throw updated.error;
      return existing.id;
    }
    if (data.users.length < 200) break;
  }
  throw new Error(`Could not create auth user ${email}: ${created.error.message}`);
}

async function main() {
  if (!process.argv.includes("--reset")) {
    console.error("This wipes all app tables and loads fake pilot data. Re-run with: npm run db:seed -- --reset");
    process.exit(1);
  }

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const secretKey = requireEnv("SUPABASE_SECRET_KEY");
  const dbUrl = requireEnv("SUPABASE_DB_URL");
  const pepper = requireEnv("IC_PEPPER");
  if (pepper.length < 32) throw new Error("IC_PEPPER must be at least 32 characters");

  const supabase = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const adminId = await ensureAuthUser(supabase.auth.admin, STAFF.admin.email, requireEnv("SEED_ADMIN_PASSWORD"));
  const guruId = await ensureAuthUser(supabase.auth.admin, STAFF.guru.email, requireEnv("SEED_GURU_PASSWORD"));
  console.log("Auth users ready:", STAFF.admin.email, STAFF.guru.email);

  // Supabase requires TLS. Like psql's sslmode=require, this encrypts without pinning the CA.
  const db = new Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
  await db.connect();
  try {
    await seedDatabase(db, { adminId, guruId, pepper });
  } finally {
    await db.end();
  }
  console.log("Seed complete: 1 school, 2 classes, 5 subjects, 6 fake pupils, 90 TP records.");
}

main().catch((error: unknown) => {
  // Error messages from this script never contain IC numbers or secrets.
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
