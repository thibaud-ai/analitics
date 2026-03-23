/**
 * Ratios client en pied de colonne (cumuls fin de mois).
 * Tous les retours sont en fraction 0–1 ; l’UI multiplie par 100.
 */
export interface MonthFooterClientProgressRatios {
  clientProgressBeforeAdvanceRatio: number | null;
  clientProgressAfterAdvanceRatio: number | null;
}

export function computeMonthFooterClientProgressRatios(params: {
  cumulativeClientInvoicedExVatEuro: number;
  cumulativeAdvanceAmortizationEuro: number;
  totalBillableExVatEuro: number;
}): MonthFooterClientProgressRatios {
  const { cumulativeClientInvoicedExVatEuro, cumulativeAdvanceAmortizationEuro, totalBillableExVatEuro } = params;

  const clientProgressBeforeAdvanceRatio =
    totalBillableExVatEuro > 0 ? cumulativeClientInvoicedExVatEuro / totalBillableExVatEuro : null;

  const numeratorAfter = cumulativeClientInvoicedExVatEuro + cumulativeAdvanceAmortizationEuro;
  const clientProgressAfterAdvanceRatio =
    totalBillableExVatEuro > 0 ? Math.min(1, numeratorAfter / totalBillableExVatEuro) : null;

  return {
    clientProgressBeforeAdvanceRatio,
    clientProgressAfterAdvanceRatio,
  };
}

/**
 * Part des montants « sous-traitance » (sous-ouvrages feuilles rattachés à un lot) dans les totaux du mois.
 * Fractions 0–1.
 */
export function computeMonthlySupplierShareRatios(params: {
  subcontractPlannedEuro: number;
  totalPlannedEuro: number;
  subcontractActualEuro: number;
  totalActualEuro: number;
}): { supplierProgressBudgetRatio: number | null; supplierProgressActualRatio: number | null } {
  const { subcontractPlannedEuro, totalPlannedEuro, subcontractActualEuro, totalActualEuro } = params;
  return {
    supplierProgressBudgetRatio: totalPlannedEuro > 0 ? subcontractPlannedEuro / totalPlannedEuro : null,
    supplierProgressActualRatio: totalActualEuro > 0 ? subcontractActualEuro / totalActualEuro : null,
  };
}
