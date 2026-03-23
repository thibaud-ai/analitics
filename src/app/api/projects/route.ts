import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { APP_ROLE_COOKIE, canCreateProjects, parseAppRole } from "@/lib/auth/app-role";
import { createProjectSchema } from "@/lib/projects/create-project-schema";
import { createProjectWithTemplate } from "@/server/projects/create-project";
import { listProjects } from "@/server/projects/list-projects";

export function prismaErrorPayload(e: unknown) {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    const meta = e.meta ? JSON.stringify(e.meta) : "";
    const hintP2022 =
      e.code === "P2022"
        ? "Le schéma Prisma est plus récent que la base : exécutez `npm run db:push` (même DATABASE_URL que l’app), ou le script SQL `prisma/supabase-patch-acompte-st.sql` dans l’éditeur SQL Supabase."
        : null;
    const hintEnum =
      /invalid input value for enum|WorkItemKind|BILLING_INFO/i.test(e.message)
        ? "Ajoutez la valeur d’enum en base : `npx prisma db push` ou exécutez `prisma/supabase-patch-work-item-kind-billing.sql` dans l’éditeur SQL Supabase, puis redémarrez `npm run dev`."
        : null;
    const hintTimeout =
      e.code === "P2028" || e.message.includes("timeout")
        ? "Transaction trop longue ou pool saturé — réessayez."
        : null;
    return {
      error: "Erreur base de données.",
      detail: `${e.code}: ${e.message}${meta ? ` ${meta}` : ""}`,
      hint: hintP2022 ?? hintEnum ?? hintTimeout ?? "Vérifiez la connexion (pooler), npm run db:push si les tables manquent.",
    };
  }
  if (e instanceof Prisma.PrismaClientValidationError) {
    const msg = e.message;
    const hintEnum =
      /WorkItemKind|BILLING_INFO|kind/i.test(msg) || msg.includes("Invalid value for argument")
        ? "Si la base n’a pas encore la valeur d’enum : `npx prisma db push` (même DATABASE_URL que l’app), puis `npx prisma generate`. Sur Supabase existant : exécuter `prisma/supabase-patch-work-item-kind-billing.sql`."
        : "";
    const hintNumeric =
      /budgetShareOfMarketPercent|Decimal|numeric|Expected.*Decimal/i.test(msg)
        ? "Valeur numérique incompatible avec la colonne (ex. `budgetShareOfMarketPercent`). Exécutez `npx prisma db push` (même DATABASE_URL que l’app) ou le script SQL `prisma/supabase-patch-budget-share-percent-widen.sql` sur Supabase, puis `npx prisma generate` et redémarrez `npm run dev`."
        : "";
    return {
      error: "Données invalides pour la base.",
      detail: msg.split("\n").slice(0, 5).join(" "),
      hint: hintNumeric || hintEnum,
    };
  }
  const message = e instanceof Error ? e.message : String(e);
  const lines = message.split("\n").map((s) => s.trim()).filter(Boolean);
  const noise = (s: string) =>
    s.includes("TURBOPACK") || s.includes("Invalid `") || s.includes("invocation in") || s.includes("[root-of-the-server]");
  const meaningful =
    lines.find((l) => l.includes("Can't reach") || l.includes("P1001") || l.startsWith("Error [Prisma")) ??
    lines.find((l) => /password|authentication|FATAL|P[0-9]{4}/i.test(l)) ??
    lines.find((l) => !noise(l) && l.length > 10) ??
    lines.filter((l) => !noise(l)).pop() ??
    message.split("\n").map((s) => s.trim()).find(Boolean) ??
    message;
  return {
    error: "Base indisponible.",
    detail: meaningful,
    hint:
      "Si « Can't reach » : pooler Supabase (SUPABASE_POOLER_HOST ou DATABASE_URL), projet non en pause, npm run dev redémarré. Si tables manquantes : npm run db:push.",
  };
}

export async function GET() {
  try {
    const projects = await listProjects();
    return NextResponse.json({ projects });
  } catch (e) {
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}

export async function POST(req: Request) {
  try {
    const store = await cookies();
    const role = parseAppRole(store.get(APP_ROLE_COOKIE)?.value);
    if (!canCreateProjects(role)) {
      return NextResponse.json(
        { error: "Seul un super administrateur peut créer un chantier." },
        { status: 403 },
      );
    }
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const { id } = await createProjectWithTemplate(parsed.data);
    return NextResponse.json({ id }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}
