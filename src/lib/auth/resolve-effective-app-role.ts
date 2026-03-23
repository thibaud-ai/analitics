import { parseAppRole, type AppRole } from "@/lib/auth/app-role";

/**
 * Rôle utilisé pour l’UI et les PATCH : pour un super administrateur en base,
 * le cookie de rôle (sélecteur de test) prime ; sinon le rôle base uniquement.
 */
export function resolveEffectiveAppRole(dbRole: AppRole, cookieRoleRaw: string | undefined): AppRole {
  if (dbRole !== "super_admin") return dbRole;
  return parseAppRole(cookieRoleRaw);
}
