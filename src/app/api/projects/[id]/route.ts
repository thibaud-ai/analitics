import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { APP_ROLE_COOKIE, canCreateProjects, parseAppRole } from "@/lib/auth/app-role";
import { createProjectSchema } from "@/lib/projects/create-project-schema";
import { prismaErrorPayload } from "@/app/api/projects/route";
import { prisma } from "@/lib/db/prisma";
import { ProjectNotFoundError, updateProject } from "@/server/projects/update-project";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const store = await cookies();
    const role = parseAppRole(store.get(APP_ROLE_COOKIE)?.value);
    if (!canCreateProjects(role)) {
      return NextResponse.json(
        { error: "Seul un super administrateur peut modifier le cadrage du chantier." },
        { status: 403 },
      );
    }
    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    await updateProject(id, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ProjectNotFoundError) {
      return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
    }
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const store = await cookies();
    const role = parseAppRole(store.get(APP_ROLE_COOKIE)?.value);
    if (!canCreateProjects(role)) {
      return NextResponse.json(
        { error: "Seul un super administrateur peut supprimer un chantier." },
        { status: 403 },
      );
    }
    const { id } = await ctx.params;
    try {
      await prisma.project.delete({ where: { id } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") {
        return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
      }
      throw e;
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}
