import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { APP_ROLE_COOKIE, canCreateProjects, parseAppRole } from "@/lib/auth/app-role";
import { prismaErrorPayload } from "@/app/api/projects/route";
import {
  BillingInfoParentInvalidError,
  createBillingInfoLine,
} from "@/server/projects/create-billing-info-line";

const BODY = z.object({
  parentId: z.string().min(1),
  title: z.string().min(1),
  acompteStEuro: z.number().finite(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const store = await cookies();
    const role = parseAppRole(store.get(APP_ROLE_COOKIE)?.value);
    if (!canCreateProjects(role)) {
      return NextResponse.json(
        { error: "Seul un super administrateur peut ajouter des lignes au tableau." },
        { status: 403 },
      );
    }

    const { id: projectId } = await ctx.params;
    let json: unknown;
    try {
      json = await req.json();
    } catch {
      return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
    }
    const parsed = BODY.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides.", details: parsed.error.flatten() }, { status: 400 });
    }

    const result = await createBillingInfoLine(projectId, parsed.data);
    return NextResponse.json({ ok: true, workItemId: result.id });
  } catch (e) {
    if (e instanceof BillingInfoParentInvalidError) {
      return NextResponse.json(
        {
          error:
            "Sous-ouvrage invalide : choisissez une ligne feuille (sans sous-ouvrage en dessous), ou une ligne dont les seules sous-lignes sont déjà des informations de facturation.",
        },
        { status: 400 },
      );
    }
    const msg = e instanceof Error ? e.message : "";
    if (msg === "TITLE_REQUIRED") {
      return NextResponse.json({ error: "Nom requis." }, { status: 400 });
    }
    if (msg === "AMOUNT_INVALID") {
      return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
    }
    if (msg === "NO_PROJECT_MONTHS") {
      return NextResponse.json(
        { error: "Aucun mois projet pour ce chantier — vérifiez le cadrage (nombre de mois)." },
        { status: 400 },
      );
    }
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}
