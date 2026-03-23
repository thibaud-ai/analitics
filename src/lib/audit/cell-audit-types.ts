/** Une entrée d’historique pour une cellule modifiée. */
export type CellAuditEdit = {
  id: string;
  atIso: string;
  firstName: string;
  lastName: string;
  /** URL photo (optionnelle) */
  photoUrl: string | null;
  /** Libellé du champ (ex. « Prév. € ») */
  fieldLabel: string;
  /** Valeur avant modification (déjà formatée pour affichage) */
  previousLabel: string;
  /** Valeur après modification */
  newLabel: string;
};

/** Clé stable : `${rowId}::${monthIndex ?? "x"}::${fieldKey}` — monthIndex = "x" pour colonne budget. */
export type CellAuditMap = Record<string, CellAuditEdit[]>;

export function makeAuditKey(rowId: string, monthIndex: number | "budget", fieldKey: CellAuditFieldKey): string {
  return `${rowId}::${monthIndex}::${fieldKey}`;
}

export type CellAuditFieldKey =
  | "budget"
  | "prevPct"
  | "prevEuro"
  | "actPct"
  | "actEuro"
  | "diff"
  | "raf"
  | "acompte"
  | "acompteSt"
  /** Somme Acompte ST sur l’horizon (colonne sticky, lecture seule). */
  | "acompteStSum"
  /** Calculé (cadre chantier − cumul amortissements) — non éditable. */
  | "soldeAcompteAmortir";
