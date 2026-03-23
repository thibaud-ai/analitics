/**
 * Charge .env.local puis applique la résolution Supabase → DATABASE_URL avant d’invoquer Prisma CLI.
 */
import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { applyResolvedDatabaseUrl } from "../src/lib/db/resolve-database-url";

config({ path: ".env.local" });
config({ path: ".env" });

applyResolvedDatabaseUrl();

const args = process.argv.slice(2);
const result = spawnSync("npx", ["prisma", ...args], {
  stdio: "inherit",
  env: process.env,
  shell: true,
});
process.exit(result.status ?? 1);
