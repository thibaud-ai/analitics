/**
 * Écart coût (prévisionnel charge vs réel fournisseur).
 * Positif = réel inférieur au prévu (favorable), négatif = dépassement.
 */
export function computeCostVarianceEuro(
  plannedBudgetEuro: number,
  actualSupplierCostEuro: number,
): number {
  return plannedBudgetEuro - actualSupplierCostEuro;
}
