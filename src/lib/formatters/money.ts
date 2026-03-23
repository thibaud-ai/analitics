const eurFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/** Style maquette (séparateur de milliers type 1,500,000 €). */
const eurFormatterEn = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const eurCompact = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
  notation: "compact",
});

export function formatEuro(value: number, compact = false): string {
  return compact ? eurCompact.format(value) : eurFormatter.format(Math.round(value));
}

export function formatEuroEn(value: number): string {
  return eurFormatterEn.format(Math.round(value));
}

export function formatSignedEuro(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${eurFormatter.format(Math.abs(Math.round(value)))}`;
}

/** Badges Diff maquette : +10,000 € / −4,000 € (en-US). */
export function formatSignedEuroEnBadge(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${eurFormatterEn.format(Math.abs(Math.round(value)))}`;
}

/** Arrondi à 2 décimales (centimes) — évite 139 → 138,99 après conversion % ↔ €. */
export function roundEuro2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Budget ligne (€) à partir du total marché chantier et de la part %. */
export function euroFromMarketSharePercent(totalMarketEuro: number, sharePercent: number): number {
  if (totalMarketEuro <= 0) return 0;
  return roundEuro2((totalMarketEuro * sharePercent) / 100);
}

/** Part % du marché à partir du budget ligne € (alignée sur `euroFromMarketSharePercent` quand le marché > 0). */
export function marketSharePercentFromEuroLine(totalMarketEuro: number, lineEuro: number): number {
  if (totalMarketEuro <= 0) return roundPercentHundred(0);
  return roundPercentHundred((lineEuro / totalMarketEuro) * 100);
}

/**
 * Pourcentage sur l’échelle 0–100 (ex. 12 = 12 %), arrondi pour limiter la dérive IEEE
 * (ex. (12/100)×100 → 11,999… en base de données puis 11,99 € réaffichés).
 */
export function roundPercentHundred(n: number, decimals = 4): number {
  const m = 10 ** decimals;
  return Math.round(n * m) / m;
}

/** Lecture confortable (fr-FR) : espaces fines entre milliers, ex. 1 500 000 €. */
const eurReadableFr = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function formatEuroReadable(value: number): string {
  return eurReadableFr.format(Math.round(value));
}

/** Partie numérique seule (sans symbole €) — pour afficher le montant avec un suffixe € explicite à côté. */
export function formatEuroDigits(value: number): string {
  return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.round(value));
}

export function formatSignedEuroReadable(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${eurReadableFr.format(Math.abs(Math.round(value)))}`;
}
