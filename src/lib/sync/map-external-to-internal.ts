import type { ExternalMonthlyLinePayload } from "./external-api-client";

export type InternalActualPatch = {
  workItemId: string;
  actualSupplierCostEuro: number;
  actualClientInvoicedExVatEuro: number;
  advanceAmortizationEuro: number;
};

/**
 * Mappe codes externes → IDs internes (table de correspondance à stocker en DB en prod).
 */
export function mapExternalDataToInternalModel(params: {
  lines: ExternalMonthlyLinePayload[];
  codeToWorkItemId: Record<string, string>;
}): InternalActualPatch[] {
  const { lines, codeToWorkItemId } = params;
  const out: InternalActualPatch[] = [];
  for (const line of lines) {
    const workItemId = codeToWorkItemId[line.externalWorkCode];
    if (!workItemId) continue;
    out.push({
      workItemId,
      actualSupplierCostEuro: line.supplierCostEuro,
      actualClientInvoicedExVatEuro: line.clientInvoicedExVatEuro,
      advanceAmortizationEuro: line.advanceAmortizationEuro,
    });
  }
  return out;
}
