import { roundEuro2, roundPercentHundred } from "@/lib/formatters/money";

/**
 * Prévisionnel budget € = % prévisionnel × budget total de ligne.
 * Les pourcentages sont en 0–100.
 */
export function computePlannedBudgetEuro(
  forecastCompletionPercent: number,
  totalBudgetLineEuro: number,
): number {
  const pct = roundPercentHundred(forecastCompletionPercent);
  const total = roundEuro2(totalBudgetLineEuro);
  return roundEuro2((pct / 100) * total);
}
