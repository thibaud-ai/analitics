import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

/** Réservé aux utilisateurs en base avec le rôle SUPER_ADMIN (pas le compte démo). */
export async function requireSuperAdmin(): Promise<{ userId: string } | NextResponse> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  let sub: string;
  try {
    const p = await verifySessionToken(token);
    sub = typeof p.sub === "string" ? p.sub : "";
  } catch {
    return NextResponse.json({ error: "Session invalide." }, { status: 401 });
  }
  if (!sub || sub === "demo") {
    return NextResponse.json({ error: "Action réservée à un super administrateur connecté en base." }, { status: 403 });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: sub },
      select: { id: true, appRole: true },
    });
    if (!user || user.appRole !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Droits insuffisants." }, { status: 403 });
    }
    return { userId: user.id };
  } catch {
    return NextResponse.json({ error: "Base indisponible." }, { status: 503 });
  }
}
