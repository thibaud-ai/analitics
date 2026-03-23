import { NextResponse } from "next/server";
import { loadProjectDashboard } from "@/server/projects/load-project-dashboard";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const data = await loadProjectDashboard(id);
    if (!data) {
      return NextResponse.json({ error: "Projet introuvable" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Base indisponible." }, { status: 503 });
  }
}
