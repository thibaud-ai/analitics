import type {
  ProjectFinancialFrame,
  ProjectSyncDisplayState,
  WorkItemDashboardNode,
  WorkItemMonthInput,
} from "@/lib/domain/project-dashboard";
import { roundEuro2, roundPercentHundred } from "@/lib/formatters/money";
import { isBillingInfoWorkItemDb } from "@/lib/projects/billing-info-line";
import { prisma } from "@/lib/db/prisma";

export async function loadProjectDashboard(projectId: string): Promise<{
  frame: ProjectFinancialFrame;
  workItems: WorkItemDashboardNode[];
  sync: ProjectSyncDisplayState;
} | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      months: { orderBy: { monthIndex: "asc" } },
      workItems: {
        orderBy: { sortOrder: "asc" },
        include: {
          plans: true,
          actuals: true,
        },
      },
    },
  });

  if (!project) return null;

  const monthIdToIndex = new Map(project.months.map((m) => [m.id, m.monthIndex]));
  const fc = project.forecastMonthCount;

  const frame: ProjectFinancialFrame = {
    name: project.name,
    clientName: project.clientName,
    startDateIso: project.startDate.toISOString().slice(0, 10),
    forecastMonthCount: fc,
    monthlyClientBillingEuro: Number(project.monthlyClientBillingEuro),
    additionalWorksEuro: Number(project.additionalWorksEuro),
    totalMarketEuro: Number(project.totalMarketEuro),
    startingAdvanceEuro: Number(project.startingAdvanceEuro),
    totalBillableExVatEuro: Number(project.totalBillableExVatEuro),
  };

  const parentIdsWithChildren = new Set<string>();
  for (const w of project.workItems) {
    if (w.parentId) parentIdsWithChildren.add(w.parentId);
  }
  const hasChildren = (id: string) => parentIdsWithChildren.has(id);

  const market = Number(project.totalMarketEuro);

  const workItems: WorkItemDashboardNode[] = project.workItems.map((w) => {
    const months: Record<number, WorkItemMonthInput> = {};
    for (let i = 1; i <= fc; i++) {
      months[i] = {
        forecastCompletionPercent: 0,
        actualSupplierCostEuro: 0,
        actualClientInvoicedExVatEuro: 0,
        advanceAmortizationEuro: 0,
        acompteStEuro: 0,
        forecastProvenance: "EDITABLE",
        actualProvenance: "IMPORTED",
      };
    }
    for (const p of w.plans) {
      const mi = monthIdToIndex.get(p.projectMonthId);
      if (mi == null || !months[mi]) continue;
      months[mi].forecastCompletionPercent = roundPercentHundred(Number(p.forecastCompletionPercent));
    }
    for (const a of w.actuals) {
      const mi = monthIdToIndex.get(a.projectMonthId);
      if (mi == null || !months[mi]) continue;
      months[mi].actualSupplierCostEuro = roundEuro2(Number(a.actualSupplierCostEuro));
      months[mi].actualClientInvoicedExVatEuro = roundEuro2(Number(a.actualClientInvoicedExVatEuro));
      months[mi].advanceAmortizationEuro = roundEuro2(Number(a.advanceAmortizationEuro));
      months[mi].acompteStEuro = roundEuro2(Number(a.acompteStEuro));
    }

    const bi = isBillingInfoWorkItemDb({ kind: w.kind, code: w.code });
    let sharePct = roundPercentHundred(Number(w.budgetShareOfMarketPercent));
    let lineEuro: number;

    if (bi) {
      lineEuro = 0;
      sharePct = 0;
    } else if (hasChildren(w.id)) {
      lineEuro = roundEuro2(Number(w.totalBudgetEuro));
      if (sharePct === 0 && market > 0 && lineEuro > 0) {
        sharePct = roundPercentHundred((lineEuro / market) * 100);
      }
    } else {
      /** Feuille : `totalBudgetEuro` en base est la référence (saisie ou recalcul marché).
       * Recalculer le % depuis € × marché évite la dérive « € → % arrondi → € » (ex. 1000 → 999,60). */
      lineEuro = roundEuro2(Number(w.totalBudgetEuro));
      if (market > 0 && lineEuro > 0) {
        sharePct = roundPercentHundred((lineEuro / market) * 100);
      } else {
        sharePct = roundPercentHundred(Number(w.budgetShareOfMarketPercent));
      }
    }

    return {
      id: w.id,
      parentId: w.parentId,
      title: w.title,
      code: w.code ?? undefined,
      sortOrder: w.sortOrder,
      totalBudgetEuro: lineEuro,
      budgetShareOfMarketPercent: sharePct,
      rowKind:
        w.kind === "PARENT"
          ? "PARENT"
          : bi
            ? "BILLING_INFO"
            : "CHILD",
      placeholderNote: w.placeholderNote ?? undefined,
      activeFromMonthIndex: w.activeFromMonthIndex ?? undefined,
      months,
    };
  });

  const lastOk = await prisma.projectSyncRun.findFirst({
    where: { projectId, status: "SUCCESS", completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
  });

  const sync: ProjectSyncDisplayState = {
    status: lastOk ? "SUCCESS" : "PENDING",
    lastSuccessAtIso: lastOk?.completedAt?.toISOString() ?? null,
    lastErrorMessage: null,
  };

  return { frame, workItems, sync };
}
