import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { prismaRoleToApp } from "@/lib/auth/app-role-map";
import { APP_ROLE_COOKIE, parseAppRole } from "@/lib/auth/app-role";
import { resolveEffectiveAppRole } from "@/lib/auth/resolve-effective-app-role";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

export async function GET() {
  const store = await cookies();
  const t = store.get(SESSION_COOKIE)?.value;
  if (!t) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  try {
    const payload = await verifySessionToken(t);
    const sub = typeof payload.sub === "string" ? payload.sub : null;
    const email = typeof payload.email === "string" ? payload.email : null;
    if (!sub || !email) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    if (sub === "demo") {
      const appRole = parseAppRole(
        typeof payload.appRole === "string" && payload.appRole
          ? payload.appRole
          : store.get(APP_ROLE_COOKIE)?.value,
      );
      return NextResponse.json({
        user: {
          id: sub,
          email,
          name: payload.name ?? "Démo",
          firstName: null as string | null,
          lastName: null as string | null,
          imageUrl: null as string | null,
          appRole,
        },
      });
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: sub },
        select: {
          id: true,
          email: true,
          name: true,
          firstName: true,
          lastName: true,
          imageUrl: true,
          appRole: true,
        },
      });
      if (!user) {
        return NextResponse.json({ user: null }, { status: 401 });
      }
      const dbRole = prismaRoleToApp(user.appRole);
      const appRole = resolveEffectiveAppRole(dbRole, store.get(APP_ROLE_COOKIE)?.value);
      return NextResponse.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          firstName: user.firstName,
          lastName: user.lastName,
          imageUrl: user.imageUrl,
          appRole,
        },
      });
    } catch {
      return NextResponse.json({ user: null }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ user: null }, { status: 401 });
  }
}
