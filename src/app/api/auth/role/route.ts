import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prismaRoleToApp } from "@/lib/auth/app-role-map";
import { APP_ROLE_COOKIE, parseAppRole, type AppRole } from "@/lib/auth/app-role";
import { prisma } from "@/lib/db/prisma";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

const COOKIE_OPTS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax" as const,
  httpOnly: false,
};

export async function GET() {
  const store = await cookies();
  const role = parseAppRole(store.get(APP_ROLE_COOKIE)?.value);
  return NextResponse.json({ role });
}

export async function POST(req: Request) {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  let payload;
  try {
    payload = await verifySessionToken(token);
  } catch {
    return NextResponse.json({ error: "Session invalide." }, { status: 401 });
  }
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  if (sub !== "demo") {
    const user = await prisma.user.findUnique({
      where: { id: sub },
      select: { appRole: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 403 });
    }
    if (prismaRoleToApp(user.appRole) !== "super_admin") {
      return NextResponse.json(
        { error: "Seul un super administrateur peut utiliser le sélecteur de rôle de test." },
        { status: 403 },
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const raw = typeof body === "object" && body !== null && "role" in body ? (body as { role?: unknown }).role : undefined;
  const role = parseAppRole(typeof raw === "string" ? raw : null) as AppRole;
  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(APP_ROLE_COOKIE, role, COOKIE_OPTS);
  return res;
}
