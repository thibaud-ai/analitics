/**
 * Reste à facturer (ligne) — convention MVP : plafond = budget de ligne.
 * @see docs/FORMULAS.md
 */
export function computeRemainingToInvoiceLineEuro(
  totalBudgetLineEuro: number,
  cumulativeClientInvoicedExVatEuro: number,
): number {
  return Math.max(0, totalBudgetLineEuro - cumulativeClientInvoicedExVatEuro);
}
