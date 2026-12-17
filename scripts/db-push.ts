/**
 * Applies supabase/migrations to the remote project using SUPABASE_DB_URL from .env.local.
 * Usage: npm run db:push            (add -- --dry-run to preview)
 */
import { config } from "dotenv";
import { spawnSync } from "node:child_process";

config({ path: ".env.local", quiet: true });

const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl) {
  console.error("Missing SUPABASE_DB_URL in .env.local");
  process.exit(1);
}

const extra = process.argv.slice(2);
const result = spawnSync("npx", ["supabase", "db", "push", `--remote=${dbUrl}`, "--yes", ...extra], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
