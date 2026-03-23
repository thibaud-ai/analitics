import { computePlannedBudgetEuro } from "@/lib/calculations/planned-budget";
import { ALL_BILLING_INFO_WORK_ITEM_CODES } from "@/lib/projects/billing-info-line";
import { roundEuro2 } from "@/lib/formatters/money";
import { prisma } from "@/lib/db/prisma";

const ADVANCE_ROW_ID = "wi-advance";

export async function getTotalConstructionBudgetEuro(projectId: string): Promise<number> {
  const items = await prisma.workItem.findMany({
    where: {
      projectId,
      id: { not: ADVANCE_ROW_ID },
      children: { none: {} },
      /** Lignes info facturation = code réservé uniquement (pas `kind: BILLING_INFO` : enum parfois absent en base). */
      OR: [{ code: null }, { code: { notIn: [...ALL_BILLING_INFO_WORK_ITEM_CODES] } }],
    },
    select: { totalBudgetEuro: true },
  });
  return roundEuro2(items.reduce((s, w) => s + Number(w.totalBudgetEuro), 0));
}

/** Somme des Prév. € feuilles (hors parents, hors ligne avance) pour les mois d’index &lt; `monthIndex`. */
export async function getCumulativePlannedEuroBeforeMonth(projectId: string, monthIndex: number): Promise<number> {
  if (monthIndex <= 1) return 0;

  const months = await prisma.projectMonth.findMany({
    where: { projectId, monthIndex: { lt: monthIndex } },
    select: { id: true },
  });
  if (months.length === 0) return 0;

  const monthIds = months.map((m) => m.id);

  const plans = await prisma.workItemMonthlyPlan.findMany({
    where: {
      projectMonthId: { in: monthIds },
      workItem: {
        projectId,
        id: { not: ADVANCE_ROW_ID },
        children: { none: {} },
        OR: [{ code: null }, { code: { notIn: [...ALL_BILLING_INFO_WORK_ITEM_CODES] } }],
      },
    },
    select: {
      forecastCompletionPercent: true,
      workItem: { select: { totalBudgetEuro: true } },
    },
  });

  let sum = 0;
  for (const p of plans) {
    const pct = Number(p.forecastCompletionPercent);
    const total = Number(p.workItem.totalBudgetEuro);
    sum += computePlannedBudgetEuro(pct, total);
  }
  return roundEuro2(sum);
}

export function isForecastLockedByPriorCumulative(
  cumulativePlannedEuroBeforeMonth: number,
  totalConstructionBudgetEuro: number,
): boolean {
  if (totalConstructionBudgetEuro <= 0) return false;
  return roundEuro2(cumulativePlannedEuroBeforeMonth) >= roundEuro2(totalConstructionBudgetEuro);
}
