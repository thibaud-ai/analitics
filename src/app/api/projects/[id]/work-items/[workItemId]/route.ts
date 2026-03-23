import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { APP_ROLE_COOKIE, canCreateProjects, parseAppRole } from "@/lib/auth/app-role";
import { prismaErrorPayload } from "@/app/api/projects/route";
import {
  DeleteBillingNotAllowedError,
  DeleteBillingNotFoundError,
  deleteBillingInfoLines,
} from "@/server/projects/delete-billing-info-lines";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string; workItemId: string }> }) {
  try {
    const store = await cookies();
    const role = parseAppRole(store.get(APP_ROLE_COOKIE)?.value);
    if (!canCreateProjects(role)) {
      return NextResponse.json(
        { error: "Seul un super administrateur peut supprimer des lignes du tableau." },
        { status: 403 },
      );
    }

    const { id: projectId, workItemId } = await ctx.params;
    await deleteBillingInfoLines(projectId, workItemId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof DeleteBillingNotFoundError) {
      return NextResponse.json({ error: "Ligne introuvable." }, { status: 404 });
    }
    if (e instanceof DeleteBillingNotAllowedError) {
      return NextResponse.json(
        { error: "Seules les lignes « information de facturation » peuvent être supprimées ici." },
        { status: 400 },
      );
    }
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}
