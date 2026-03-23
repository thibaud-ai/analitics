const pct = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const pctEn = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

/** ratio 0–1 → affichage */
export function formatRatioAsPercent(ratio: number | null): string {
  if (ratio === null || Number.isNaN(ratio)) return "—";
  return pct.format(ratio);
}

/** ratio 0–1 — libellés maquette (ex. 21.0%). */
export function formatRatioAsPercentEn(ratio: number | null): string {
  if (ratio === null || Number.isNaN(ratio)) return "—";
  return pctEn.format(ratio);
}

/** valeur déjà en 0–100 */
export function formatHundredthAsPercent(value: number): string {
  return pct.format(value / 100);
}

/** Partie numérique seule pour un pourcentage 0–100 (sans signe %) — pour suffixe % explicite. */
export function formatHundredthPercentDigits(value: number): string {
  return value.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 4 });
}

/** valeur 0–100 — format anglais (Plan %, Act %). */
export function formatHundredthAsPercentEn(value: number): string {
  return pctEn.format(value / 100);
}

const coeffFmt = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 3,
});

/** Coefficient total marché / budget travaux (somme ouvrages) — ratio typiquement > 1 si marge commerciale. */
export function formatCoefficient(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  return coeffFmt.format(value);
}
