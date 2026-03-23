import {
  BILLING_INFO_ACOMPTE_PCT_CODE,
  BILLING_INFO_APRES_ACOMPTE_CODE,
  isBillingInfoWorkItemDb,
} from "@/lib/projects/billing-info-line";
import { roundEuro2 } from "@/lib/formatters/money";
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";

export class BillingInfoParentInvalidError extends Error {
  constructor() {
    super("BILLING_INFO_PARENT_INVALID");
    this.name = "BillingInfoParentInvalidError";
  }
}

const TITLE_APRES = "A facturer après acompte";

async function createBillingWorkItemWithMonths(
  tx: Prisma.TransactionClient,
  args: {
    projectId: string;
    parentId: string;
    sortOrder: number;
    code: string;
    title: string;
    /** Acompte ST uniquement sur la première ligne (libellé saisi), premier mois. */
    acompteStFirstMonthEuro: number;
    months: { id: string; monthIndex: number }[];
    firstMonthIndex: number;
  },
): Promise<{ id: string }> {
  const euro = roundEuro2(args.acompteStFirstMonthEuro);
  const wi = await tx.workItem.create({
    data: {
      projectId: args.projectId,
      parentId: args.parentId,
      kind: "CHILD",
      code: args.code,
      title: args.title,
      totalBudgetEuro: 0,
      budgetShareOfMarketPercent: 0,
      sortOrder: args.sortOrder,
    },
  });

  for (const pm of args.months) {
    await tx.workItemMonthlyPlan.create({
      data: {
        workItemId: wi.id,
        projectMonthId: pm.id,
        forecastCompletionPercent: 0,
        provenance: "MANUAL",
      },
    });
    await tx.workItemMonthlyActual.create({
      data: {
        workItemId: wi.id,
        projectMonthId: pm.id,
        actualSupplierCostEuro: 0,
        actualClientInvoicedExVatEuro: 0,
        advanceAmortizationEuro: 0,
        acompteStEuro: pm.monthIndex === args.firstMonthIndex ? euro : 0,
        provenance: "MANUAL",
      },
    });
  }

  return { id: wi.id };
}

/**
 * Ajoute deux lignes « information de facturation » rattachées à un **sous-ouvrage** (ligne feuille CHILD).
 * L’Acompte ST est enregistré sur la première ligne (libellé saisi) pour le premier mois du chantier.
 */
export async function createBillingInfoLine(
  projectId: string,
  input: { parentId: string; title: string; acompteStEuro: number },
): Promise<{ id: string }> {
  const title = input.title.trim();
  if (title.length === 0) {
    throw new Error("TITLE_REQUIRED");
  }
  const euro = roundEuro2(input.acompteStEuro);
  if (euro < 0 || euro > 1e15) {
    throw new Error("AMOUNT_INVALID");
  }
  if (input.parentId === "wi-advance") {
    throw new BillingInfoParentInvalidError();
  }

  return prisma.$transaction(async (tx) => {
    /** Parent = sous-ouvrage (feuille CHILD) : pas d’enfant ouvrage hors facturation ; uniquement des lignes info facturation si déjà créées. */
    const parent = await tx.workItem.findFirst({
      where: {
        id: input.parentId,
        projectId,
        kind: "CHILD",
      },
      include: {
        children: { select: { id: true, kind: true, code: true } },
      },
    });
    if (!parent) {
      throw new BillingInfoParentInvalidError();
    }
    if (isBillingInfoWorkItemDb({ kind: parent.kind, code: parent.code })) {
      throw new BillingInfoParentInvalidError();
    }
    for (const ch of parent.children) {
      if (!isBillingInfoWorkItemDb({ kind: ch.kind, code: ch.code })) {
        throw new BillingInfoParentInvalidError();
      }
    }

    const lastSibling = await tx.workItem.findFirst({
      where: { parentId: input.parentId },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });
    let sortOrder = (lastSibling?.sortOrder ?? -1) + 1;

    const months = await tx.projectMonth.findMany({
      where: { projectId },
      orderBy: { monthIndex: "asc" },
      select: { id: true, monthIndex: true },
    });
    if (months.length === 0) {
      throw new Error("NO_PROJECT_MONTHS");
    }
    const firstMonthIndex = months[0]!.monthIndex;

    const acompte = await createBillingWorkItemWithMonths(tx, {
      projectId,
      parentId: input.parentId,
      sortOrder: sortOrder++,
      code: BILLING_INFO_ACOMPTE_PCT_CODE,
      title,
      acompteStFirstMonthEuro: euro,
      months,
      firstMonthIndex,
    });

    await createBillingWorkItemWithMonths(tx, {
      projectId,
      parentId: input.parentId,
      sortOrder,
      code: BILLING_INFO_APRES_ACOMPTE_CODE,
      title: TITLE_APRES,
      acompteStFirstMonthEuro: 0,
      months,
      firstMonthIndex,
    });

    return { id: acompte.id };
  });
}
