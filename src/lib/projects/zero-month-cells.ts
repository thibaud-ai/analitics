import type { WorkItemMonthInput } from "@/lib/domain/project-dashboard";

export function emptyMonthInput(): WorkItemMonthInput {
  return {
    forecastCompletionPercent: 0,
    actualSupplierCostEuro: 0,
    actualClientInvoicedExVatEuro: 0,
    advanceAmortizationEuro: 0,
    acompteStEuro: 0,
    forecastProvenance: "EDITABLE",
    actualProvenance: "IMPORTED",
  };
}

export function zeroMonthsRecord(forecastMonthCount: number): Record<number, WorkItemMonthInput> {
  const rec: Record<number, WorkItemMonthInput> = {};
  for (let i = 1; i <= forecastMonthCount; i++) {
    rec[i] = emptyMonthInput();
  }
  return rec;
}
