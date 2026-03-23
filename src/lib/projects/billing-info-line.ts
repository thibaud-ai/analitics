/** Code réservé (colonne `WorkItem.code`) — évite l’enum DB `BILLING_INFO` pour les bases non migrées. */
export const BILLING_INFO_WORK_ITEM_CODE = "__BILLING_INFO__";
/** Ligne « Acompte 15 % » — Prév. € dérivé (acompte ST × ratio chantier). */
export const BILLING_INFO_ACOMPTE_PCT_CODE = "__BILLING_INFO_ACOMPTE_PCT__";
/** Ligne « A facturer après acompte » — Prév. € dérivé (sous-ouvrages − ligne acompte). */
export const BILLING_INFO_APRES_ACOMPTE_CODE = "__BILLING_INFO_APRES__";

/** Tous les codes réservés aux lignes info facturation (filtres KPI / budget travaux). */
export const ALL_BILLING_INFO_WORK_ITEM_CODES: readonly string[] = [
  BILLING_INFO_WORK_ITEM_CODE,
  BILLING_INFO_ACOMPTE_PCT_CODE,
  BILLING_INFO_APRES_ACOMPTE_CODE,
];

export function isBillingInfoWorkItemDb(w: { kind: string; code: string | null }): boolean {
  if (w.kind === "BILLING_INFO") return true;
  if (w.code == null) return false;
  return ALL_BILLING_INFO_WORK_ITEM_CODES.includes(w.code);
}

/** Ligne où l’Acompte ST est saisi (pas la ligne « après acompte » calculée). */
export function isBillingAcompteStEditableLineDb(w: { kind: string; code: string | null }): boolean {
  return isBillingInfoWorkItemDb(w) && w.code !== BILLING_INFO_APRES_ACOMPTE_CODE;
}
