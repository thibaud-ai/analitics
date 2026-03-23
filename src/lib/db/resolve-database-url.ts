import { config } from "dotenv";
import { resolve } from "node:path";

/** Charge .env avant lecture (Turbopack / ordre de chargement Next ne garantit pas process.env tout de suite). */
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

/**
 * Prisma attend `DATABASE_URL`. Si elle est absente, on la déduit du projet Supabase :
 * `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_DB_PASSWORD` + optionnellement `SUPABASE_POOLER_HOST`.
 *
 * - **Pooler (recommandé)** : utilisateur `postgres.<project-ref>`, hôte du type
 *   `aws-1-eu-west-1.pooler.supabase.com` (voir Database → Connection string → Session pooler).
 * - **Direct** : `postgres` @ `db.<ref>.supabase.co:5432` — souvent bloqué depuis certains réseaux.
 *
 * On lit les variables avec `process.env['…']` pour éviter les soucis Turbopack.
 */
export function getResolvedDatabaseUrl(): string | undefined {
  const explicit = process.env["DATABASE_URL"];
  if (explicit) return explicit;

  const supabaseUrl = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  const password = process.env["SUPABASE_DB_PASSWORD"];
  if (!supabaseUrl || !password) return undefined;
  try {
    const hostname = new URL(supabaseUrl).hostname;
    const ref = hostname.split(".")[0];
    const pwd = encodeURIComponent(password);
    const poolerHost = process.env["SUPABASE_POOLER_HOST"]?.trim();
    const poolerPort = process.env["SUPABASE_POOLER_PORT"]?.trim() || "5432";
    const usePgBouncer =
      process.env["SUPABASE_POOLER_PGBOUNCER"] === "1" ||
      process.env["SUPABASE_POOLER_PGBOUNCER"] === "true";

    if (poolerHost) {
      const user = `postgres.${ref}`;
      const params = new URLSearchParams();
      params.set("sslmode", "require");
      if (usePgBouncer) {
        params.set("pgbouncer", "true");
        params.set("connection_limit", "1");
      }
      return `postgresql://${encodeURIComponent(user)}:${pwd}@${poolerHost}:${poolerPort}/postgres?${params.toString()}`;
    }

    return `postgresql://postgres:${pwd}@db.${ref}.supabase.co:5432/postgres?sslmode=require`;
  } catch {
    return undefined;
  }
}

export function applyResolvedDatabaseUrl(): void {
  const resolved = getResolvedDatabaseUrl();
  if (resolved && !process.env["DATABASE_URL"]) {
    process.env["DATABASE_URL"] = resolved;
  }
}
