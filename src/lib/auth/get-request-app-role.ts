import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { prismaRoleToApp } from "@/lib/auth/app-role-map";
import { APP_ROLE_COOKIE, parseAppRole, type AppRole } from "@/lib/auth/app-role";
import { resolveEffectiveAppRole } from "@/lib/auth/resolve-effective-app-role";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

/** Rôle applicatif pour la session courante (JWT + base, ou démo + cookie). */
export async function getRequestAppRole(): Promise<AppRole | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  let payload;
  try {
    payload = await verifySessionToken(token);
  } catch {
    return null;
  }
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) return null;

  if (sub === "demo") {
    return parseAppRole(
      typeof payload.appRole === "string" && payload.appRole ? payload.appRole : store.get(APP_ROLE_COOKIE)?.value,
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: sub },
      select: { appRole: true },
    });
    if (!user) return null;
    const dbRole = prismaRoleToApp(user.appRole);
    return resolveEffectiveAppRole(dbRole, store.get(APP_ROLE_COOKIE)?.value);
  } catch {
    return null;
  }
}
