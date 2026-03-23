/**
 * Marge brute = (budget travaux / (facturation mensuelle + TS)) − 1
 * = (somme budgets ouvrages / total marché) − 1. Affichage en % (ex. 5 → 500 % via formatRatioAsPercent).
 */
export function computeGrossMarginRatio(
  totalConstructionBudgetEuro: number,
  totalMarketEuro: number,
): number | null {
  if (totalMarketEuro <= 0) return null;
  return totalConstructionBudgetEuro / totalMarketEuro - 1;
}

/**
 * Coefficient = total marché / somme des budgets ouvrages (budget travaux, lignes feuilles).
 * Compare le cadrage commercial au volume de travaux budgété (ex. 1 200 000 / 320 000 = 3,75).
 */
export function computeCoefficientMarketRatio(
  totalMarketEuro: number,
  totalConstructionBudgetEuro: number,
): number | null {
  if (totalConstructionBudgetEuro <= 0) return null;
  return totalMarketEuro / totalConstructionBudgetEuro;
}
