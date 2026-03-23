import { Prisma } from "@prisma/client";
import { buildProjectMonthDefinitions } from "@/lib/dates/project-months";
import { demoResidenceChevinWorkItems } from "@/data/demo-residence-chevin";
import { roundPercentHundred } from "@/lib/formatters/money";
import type { CreateProjectInput } from "@/lib/projects/create-project-schema";
import { zeroMonthsRecord } from "@/lib/projects/zero-month-cells";
import { prisma } from "@/lib/db/prisma";

const DEMO_REF_MARKET = 1_500_000;

function startDateUtcNoon(isoDate: string): Date {
  const d = new Date(`${isoDate}T12:00:00.000Z`);
  return d;
}

export async function ensureDefaultOrganization() {
  return prisma.organization.upsert({
    where: { slug: "default" },
    create: { name: "Default", slug: "default" },
    update: {},
  });
}

export async function createProjectWithTemplate(input: CreateProjectInput): Promise<{ id: string }> {
  const org = await ensureDefaultOrganization();
  const scale = input.totalMarketEuro / DEMO_REF_MARKET;
  const monthDefs = buildProjectMonthDefinitions(input.startDateIso, input.forecastMonthCount, "fr");

  const project = await prisma.$transaction(
    async (tx) => {
      const p = await tx.project.create({
        data: {
          organizationId: org.id,
          name: input.name,
          clientName: input.clientName,
          startDate: startDateUtcNoon(input.startDateIso),
          forecastMonthCount: input.forecastMonthCount,
          monthlyClientBillingEuro: new Prisma.Decimal(input.monthlyClientBillingEuro),
          additionalWorksEuro: new Prisma.Decimal(input.additionalWorksEuro),
          totalMarketEuro: new Prisma.Decimal(input.totalMarketEuro),
          startingAdvanceEuro: new Prisma.Decimal(input.startingAdvanceEuro),
          /** Plafond HT facturable client : aligné sur le total marché à la création (affiché dans les tableaux). */
          totalBillableExVatEuro: new Prisma.Decimal(input.totalMarketEuro),
        },
      });

      const monthRows: { id: string; monthIndex: number }[] = [];
      for (const m of monthDefs) {
        const row = await tx.projectMonth.create({
          data: {
            projectId: p.id,
            monthIndex: m.monthIndex,
            periodStart: new Date(m.periodStartIso),
            periodLabel: m.label,
          },
        });
        monthRows.push({ id: row.id, monthIndex: row.monthIndex });
      }

      const idMap = new Map<string, string>();
      const zeroed = zeroMonthsRecord(input.forecastMonthCount);

      for (const node of demoResidenceChevinWorkItems) {
        const scaledBudget = Math.round(node.totalBudgetEuro * scale);
        const sharePct =
          input.totalMarketEuro > 0
            ? roundPercentHundred((scaledBudget / input.totalMarketEuro) * 100)
            : 0;

        const wi = await tx.workItem.create({
          data: {
            projectId: p.id,
            parentId: node.parentId ? idMap.get(node.parentId) ?? null : null,
            kind: node.rowKind === "PARENT" ? "PARENT" : "CHILD",
            title: node.title,
            code: node.code ?? null,
            sortOrder: node.sortOrder,
            totalBudgetEuro: new Prisma.Decimal(scaledBudget),
            budgetShareOfMarketPercent: new Prisma.Decimal(String(sharePct)),
            activeFromMonthIndex: node.activeFromMonthIndex ?? null,
            placeholderNote: node.placeholderNote ?? null,
          },
        });
        idMap.set(node.id, wi.id);
      }

      const plansData: Prisma.WorkItemMonthlyPlanCreateManyInput[] = [];
      const actualsData: Prisma.WorkItemMonthlyActualCreateManyInput[] = [];

      for (const node of demoResidenceChevinWorkItems) {
        const wiId = idMap.get(node.id);
        if (!wiId) continue;
        for (const { id: projectMonthId, monthIndex } of monthRows) {
          const cell = zeroed[monthIndex];
          if (!cell) continue;
          plansData.push({
            workItemId: wiId,
            projectMonthId,
            forecastCompletionPercent: cell.forecastCompletionPercent,
          });
          actualsData.push({
            workItemId: wiId,
            projectMonthId,
            actualSupplierCostEuro: cell.actualSupplierCostEuro,
            actualClientInvoicedExVatEuro: cell.actualClientInvoicedExVatEuro,
            advanceAmortizationEuro: cell.advanceAmortizationEuro,
            acompteStEuro: cell.acompteStEuro ?? 0,
          });
        }
      }

      await tx.workItemMonthlyPlan.createMany({ data: plansData });
      await tx.workItemMonthlyActual.createMany({ data: actualsData });

      return p;
    },
    {
      maxWait: 15_000,
      timeout: 120_000,
    },
  );

  return { id: project.id };
}
