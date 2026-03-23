import { Prisma } from "@prisma/client";
import { buildProjectMonthDefinitions } from "@/lib/dates/project-months";
import { roundEuro2 } from "@/lib/formatters/money";
import type { CreateProjectInput } from "@/lib/projects/create-project-schema";
import { ALL_BILLING_INFO_WORK_ITEM_CODES } from "@/lib/projects/billing-info-line";
import { emptyMonthInput } from "@/lib/projects/zero-month-cells";
import { prisma } from "@/lib/db/prisma";

function dec(n: number): Prisma.Decimal {
  return new Prisma.Decimal(String(n));
}

function startDateUtcNoon(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00.000Z`);
}

export class ProjectNotFoundError extends Error {
  constructor() {
    super("PROJECT_NOT_FOUND");
    this.name = "ProjectNotFoundError";
  }
}

/**
 * Met à jour le cadrage chantier et synchronise les mois projet (périodes, extension / réduction).
 * `totalBillableExVatEuro` est aligné sur `totalMarketEuro` (comme à la création).
 */
export async function updateProject(projectId: string, input: CreateProjectInput): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { id: true, forecastMonthCount: true },
      });
      if (!project) throw new ProjectNotFoundError();

      const newFc = input.forecastMonthCount;
      const oldFc = project.forecastMonthCount;
      const defs = buildProjectMonthDefinitions(input.startDateIso, newFc, "fr");

      if (newFc < oldFc) {
        await tx.projectMonth.deleteMany({
          where: { projectId, monthIndex: { gt: newFc } },
        });
      }

      const workItems = await tx.workItem.findMany({
        where: { projectId },
        select: { id: true },
      });

      const empty = emptyMonthInput();

      for (let mi = 1; mi <= newFc; mi++) {
        const def = defs[mi - 1];
        const periodStart = new Date(def.periodStartIso);
        const existing = await tx.projectMonth.findUnique({
          where: { projectId_monthIndex: { projectId, monthIndex: mi } },
        });

        if (existing) {
          await tx.projectMonth.update({
            where: { id: existing.id },
            data: { periodStart, periodLabel: def.label },
          });
        } else {
          const row = await tx.projectMonth.create({
            data: {
              projectId,
              monthIndex: mi,
              periodStart,
              periodLabel: def.label,
            },
          });
          for (const wi of workItems) {
            await tx.workItemMonthlyPlan.create({
              data: {
                workItemId: wi.id,
                projectMonthId: row.id,
                forecastCompletionPercent: dec(empty.forecastCompletionPercent),
                provenance: "MANUAL",
              },
            });
            await tx.workItemMonthlyActual.create({
              data: {
                workItemId: wi.id,
                projectMonthId: row.id,
                actualSupplierCostEuro: dec(empty.actualSupplierCostEuro),
                actualClientInvoicedExVatEuro: dec(empty.actualClientInvoicedExVatEuro),
                advanceAmortizationEuro: dec(empty.advanceAmortizationEuro),
                acompteStEuro: dec(empty.acompteStEuro ?? 0),
                provenance: "IMPORTED",
              },
            });
          }
        }
      }

      await tx.project.update({
        where: { id: projectId },
        data: {
          name: input.name.trim(),
          clientName: input.clientName.trim(),
          startDate: startDateUtcNoon(input.startDateIso),
          forecastMonthCount: newFc,
          monthlyClientBillingEuro: dec(input.monthlyClientBillingEuro),
          additionalWorksEuro: dec(input.additionalWorksEuro),
          totalMarketEuro: dec(input.totalMarketEuro),
          startingAdvanceEuro: dec(input.startingAdvanceEuro),
          totalBillableExVatEuro: dec(input.totalMarketEuro),
        },
      });

      const market = Number(input.totalMarketEuro);
      const leaves = await tx.workItem.findMany({
        where: {
          projectId,
          children: { none: {} },
          OR: [{ code: null }, { code: { notIn: [...ALL_BILLING_INFO_WORK_ITEM_CODES] } }],
        },
        select: { id: true, budgetShareOfMarketPercent: true },
      });
      for (const wi of leaves) {
        const pct = Number(wi.budgetShareOfMarketPercent);
        const euro = roundEuro2((market * pct) / 100);
        await tx.workItem.update({
          where: { id: wi.id },
          data: { totalBudgetEuro: dec(euro) },
        });
      }
    },
    { maxWait: 15_000, timeout: 120_000 },
  );
}
