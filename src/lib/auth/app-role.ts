import type { CellAuditFieldKey } from "@/lib/audit/cell-audit-types";

/** Rôles métier (pilotage prévisionnel vs réel). */
export const APP_ROLES = ["super_admin", "charge_affaires", "comptable"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const DEFAULT_APP_ROLE: AppRole = "super_admin";

export const APP_ROLE_COOKIE = "buildtracker_app_role";

export function parseAppRole(raw: string | null | undefined): AppRole {
  if (raw === "charge_affaires" || raw === "comptable" || raw === "super_admin") return raw;
  return DEFAULT_APP_ROLE;
}

export function canCreateProjects(role: AppRole): boolean {
  return role === "super_admin";
}

export function canEditForecast(role: AppRole): boolean {
  return role === "super_admin" || role === "charge_affaires";
}

export function canEditActual(role: AppRole): boolean {
  return role === "super_admin" || role === "comptable";
}

/**
 * Indique si une cellule du tableau pourrait être modifiée par le rôle (prévu pour futures saisies inline / API PATCH).
 * Écart € et RàF € : réservés au super administrateur (agrégats / sensibilité).
 */
export function isFieldEditableByRole(role: AppRole, fieldKey: CellAuditFieldKey): boolean {
  if (fieldKey === "soldeAcompteAmortir" || fieldKey === "acompteStSum") return false;
  if (role === "super_admin") return true;
  switch (fieldKey) {
    case "budget":
    case "prevPct":
    case "prevEuro":
      return role === "charge_affaires";
    case "actPct":
    case "actEuro":
    case "acompte":
    case "acompteSt":
      return role === "comptable";
    case "diff":
    case "raf":
      return false;
    default:
      return false;
  }
}

export const APP_ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super administrateur",
  charge_affaires: "Chargé d'affaires",
  comptable: "Comptable",
};

/** Court descriptif affiché sous le sélecteur de rôle. */
export const APP_ROLE_HINTS: Record<AppRole, string> = {
  super_admin: "Création de chantiers et modification de toutes les données.",
  charge_affaires: "Modification du prévisionnel uniquement (budget €, Prév. % — le € est dérivé).",
  comptable: "Modification du réel uniquement (Réel % / €, Acompte ST).",
};
