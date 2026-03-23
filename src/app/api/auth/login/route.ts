import type { AppRole as PrismaAppRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { APP_ROLE_COOKIE } from "@/lib/auth/app-role";
import { prismaRoleToApp } from "@/lib/auth/app-role-map";
import { verifyPassword } from "@/lib/auth/password";
import { SESSION_COOKIE, signSession } from "@/lib/auth/session";

const ROLE_COOKIE_OPTS = {
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax" as const,
  httpOnly: false,
};

const DEMO_EMAIL = () => (process.env.DEMO_LOGIN_EMAIL ?? "demo@altea-construction.fr").toLowerCase();
const DEMO_PASS = () => process.env.DEMO_LOGIN_PASSWORD ?? "demo123";

function jsonWithSession(token: string, roleCookie?: string) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  if (roleCookie) {
    res.cookies.set(APP_ROLE_COOKIE, roleCookie, ROLE_COOKIE_OPTS);
  }
  return res;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }
  const email = typeof body === "object" && body !== null && "email" in body ? String((body as { email?: unknown }).email ?? "").trim().toLowerCase() : "";
  const password =
    typeof body === "object" && body !== null && "password" in body ? String((body as { password?: unknown }).password ?? "") : "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email et mot de passe requis." }, { status: 400 });
  }

  let dbUser: {
    id: string;
    email: string;
    name: string | null;
    passwordHash: string | null;
    appRole: PrismaAppRole;
  } | null = null;
  try {
    dbUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, passwordHash: true, appRole: true },
    });
  } catch {
    dbUser = null;
  }

  if (dbUser && !dbUser.passwordHash) {
    return NextResponse.json(
      {
        error:
          "Compte en attente : ouvrez le lien d’invitation reçu par email pour définir votre mot de passe, ou demandez un nouvel envoi à un administrateur.",
      },
      { status: 401 },
    );
  }

  if (dbUser?.passwordHash) {
    const ok = await verifyPassword(password, dbUser.passwordHash);
    if (ok) {
      const roleStr = prismaRoleToApp(dbUser.appRole);
      const token = await signSession({
        sub: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        appRole: roleStr,
      });
      return jsonWithSession(token, roleStr);
    }
    return NextResponse.json({ error: "Identifiants invalides." }, { status: 401 });
  }

  if (email === DEMO_EMAIL() && password === DEMO_PASS()) {
    const token = await signSession({ sub: "demo", email: DEMO_EMAIL(), name: "Démo", appRole: null });
    return jsonWithSession(token);
  }

  return NextResponse.json({ error: "Identifiants invalides." }, { status: 401 });
}
