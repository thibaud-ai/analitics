import type { ProjectFinancialFrame, WorkItemDashboardNode } from "@/lib/domain/project-dashboard";
import { aggregateLeafMonths, cumulativeClientInvoicedThroughMonth, getLeafWorkItems } from "./aggregates";
import { computeAdvanceBalanceAfterEachMonth, sumAdvanceAmortizationForMonth } from "./advance-balance";
import { computeCoefficientMarketRatio, computeGrossMarginRatio } from "./margin-and-coefficient";
import { computeMonthFooterClientProgressRatios } from "./monthly-footers";

const ADVANCE_ROW_ID = "wi-advance";

export function getConstructionLeaves(nodes: WorkItemDashboardNode[]): WorkItemDashboardNode[] {
  return getLeafWorkItems(nodes).filter((n) => n.id !== ADVANCE_ROW_ID && n.rowKind !== "BILLING_INFO");
}

export function totalConstructionBudgetEuro(nodes: WorkItemDashboardNode[]): number {
  return getConstructionLeaves(nodes).reduce((s, n) => s + n.totalBudgetEuro, 0);
}

export function computeDashboardKpis(params: {
  frame: ProjectFinancialFrame;
  workItems: WorkItemDashboardNode[];
  monthIndices: readonly number[];
  /** Dernier mois inclus dans les cumuls (ex. mois courant du chantier). */
  throughMonthIndex: number;
}) {
  const { frame, workItems, monthIndices, throughMonthIndex } = params;
  const constructionLeaves = getConstructionLeaves(workItems);
  const totalBudget = totalConstructionBudgetEuro(workItems);

  let cumPlanned = 0;
  let cumSupplier = 0;
  let cumClient = 0;
  for (let m = 1; m <= throughMonthIndex; m++) {
    const agg = aggregateLeafMonths(constructionLeaves, [m]).get(m);
    if (agg) {
      cumPlanned += agg.plannedBudgetEuro;
      cumSupplier += agg.actualSupplierCostEuro;
      cumClient += agg.actualClientInvoicedExVatEuro;
    }
  }

  const amortByMonth = monthIndices.map((m) =>
    sumAdvanceAmortizationForMonth(workItems, m),
  );
  const advanceBalances = computeAdvanceBalanceAfterEachMonth(frame.startingAdvanceEuro, amortByMonth);
  const advanceRemainingEuro =
    advanceBalances[throughMonthIndex - 1] ?? frame.startingAdvanceEuro;

  let totalClientInvoiced = 0;
  for (const w of constructionLeaves) {
    totalClientInvoiced += cumulativeClientInvoicedThroughMonth(w, throughMonthIndex);
  }

  const billableExVatEuro = frame.totalBillableExVatEuro;
  const remainingToInvoiceEuro = Math.max(0, billableExVatEuro - totalClientInvoiced);
  /** Part du montant facturable déjà facturée (0–1) — barre d’avancement « Reste à facturer ». */
  const invoicedShareOfBillable =
    billableExVatEuro > 0 ? Math.min(1, Math.max(0, totalClientInvoiced / billableExVatEuro)) : null;

  const grossMarginRatio = computeGrossMarginRatio(totalBudget, frame.totalMarketEuro);
  const coefficient = computeCoefficientMarketRatio(frame.totalMarketEuro, totalBudget);

  const cumulativeForecastVsActualEuro = cumPlanned - cumSupplier;

  const footersByMonth = new Map<number, ReturnType<typeof computeMonthFooterClientProgressRatios>>();
  let cumC = 0;
  let cumA = 0;
  for (const m of monthIndices) {
    const agg = aggregateLeafMonths(constructionLeaves, [m]).get(m);
    if (agg) {
      cumC += agg.actualClientInvoicedExVatEuro;
    }
    cumA += sumAdvanceAmortizationForMonth(workItems, m);
    footersByMonth.set(
      m,
      computeMonthFooterClientProgressRatios({
        cumulativeClientInvoicedExVatEuro: cumC,
        cumulativeAdvanceAmortizationEuro: cumA,
        totalBillableExVatEuro: frame.totalBillableExVatEuro,
      }),
    );
  }

  return {
    totalConstructionBudgetEuro: totalBudget,
    cumulativePlannedBudgetEuro: cumPlanned,
    cumulativeSupplierCostEuro: cumSupplier,
    cumulativeClientInvoicedExVatEuro: cumClient,
    advanceRemainingEuro,
    remainingToInvoiceEuro,
    invoicedShareOfBillable,
    grossMarginRatio,
    coefficient,
    cumulativeForecastVsActualEuro,
    footersByMonth,
  };
}
