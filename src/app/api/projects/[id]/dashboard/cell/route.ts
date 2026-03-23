import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  budgetSharePercentFromEuroDecimal,
  totalBudgetEuroToPrismaDecimal,
} from "@/lib/db/prisma-work-item-decimals";
import { roundEuro2, roundPercentHundred } from "@/lib/formatters/money";
import { isFieldEditableByRole } from "@/lib/auth/app-role";
import type { CellAuditFieldKey } from "@/lib/audit/cell-audit-types";
import { getRequestAppRole } from "@/lib/auth/get-request-app-role";
import { prismaErrorPayload } from "@/app/api/projects/route";
import { prisma } from "@/lib/db/prisma";
import {
  isBillingAcompteStEditableLineDb,
  isBillingInfoWorkItemDb,
} from "@/lib/projects/billing-info-line";
import {
  getCumulativePlannedEuroBeforeMonth,
  getTotalConstructionBudgetEuro,
  isForecastLockedByPriorCumulative,
} from "@/server/projects/forecast-cumulative-lock";

const PATCH_BODY = z
  .object({
    workItemId: z.string().min(1),
    monthIndex: z.number().int().min(1).optional(),
    field: z.enum(["budget", "prevPct", "prevEuro", "actPct", "actEuro", "acompte", "acompteSt"]),
    value: z.number().finite(),
  })
  .superRefine((data, ctx) => {
    if (data.field === "budget") {
      if (data.monthIndex != null) {
        ctx.addIssue({ code: "custom", message: "monthIndex ne doit pas être fourni pour le budget.", path: ["monthIndex"] });
      }
    } else if (data.monthIndex == null) {
      ctx.addIssue({ code: "custom", message: "monthIndex est requis pour ce champ.", path: ["monthIndex"] });
    }
  });

function clampPercent(n: number): number {
  return Math.min(100, Math.max(0, n));
}

function clampPercentRounded(n: number): number {
  return clampPercent(roundPercentHundred(n));
}

function dec(n: number): Prisma.Decimal {
  return new Prisma.Decimal(String(n));
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const role = await getRequestAppRole();
  if (!role) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const parsed = PATCH_BODY.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides.", details: parsed.error.flatten() }, { status: 400 });
  }

  const { workItemId, field, value } = parsed.data;
  const monthIndex = parsed.data.monthIndex;

  const fieldKey = field as CellAuditFieldKey;
  if (!isFieldEditableByRole(role, fieldKey)) {
    return NextResponse.json({ error: "Votre rôle ne permet pas de modifier ce champ." }, { status: 403 });
  }

  const { id: projectId } = await ctx.params;

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, forecastMonthCount: true, totalMarketEuro: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
    }

    const workItem = await prisma.workItem.findFirst({
      where: { id: workItemId, projectId },
      include: {
        children: { select: { kind: true, code: true } },
      },
    });
    if (!workItem) {
      return NextResponse.json({ error: "Ligne introuvable." }, { status: 404 });
    }
    /** Sous-ouvrage avec uniquement des lignes info facturation en dessous : saisie comme une feuille. */
    const hasNonBillingChild = workItem.children.some(
      (c) => !isBillingInfoWorkItemDb({ kind: c.kind, code: c.code }),
    );
    if (hasNonBillingChild) {
      return NextResponse.json(
        {
          error:
            "La modification directe est limitée aux lignes feuilles (sans sous-ouvrage). Les totaux des lots se déduisent des lignes en dessous.",
        },
        { status: 400 },
      );
    }

    const isBillingInfo = isBillingInfoWorkItemDb({ kind: workItem.kind, code: workItem.code });
    const canEditAcompteStOnBillingLine = isBillingAcompteStEditableLineDb({
      kind: workItem.kind,
      code: workItem.code,
    });

    if (isBillingInfo && field !== "acompteSt") {
      return NextResponse.json(
        { error: "Cette ligne d'information de facturation ne modifie que l'Acompte ST." },
        { status: 400 },
      );
    }
    if (isBillingInfo && field === "acompteSt" && !canEditAcompteStOnBillingLine) {
      return NextResponse.json(
        { error: "Cette ligne est calculée ; l'Acompte ST se saisit sur la ligne « Acompte 15 % »." },
        { status: 400 },
      );
    }

    const totalBudgetEuro = Number(workItem.totalBudgetEuro);

    if (field === "budget") {
      if (isBillingInfo) {
        return NextResponse.json({ error: "Le budget de cette ligne est fixé à 0 €." }, { status: 400 });
      }
      if (value < 0 || value > 1e15) {
        return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
      }
      const euroIn = roundEuro2(value);
      const marketD = new Prisma.Decimal(project.totalMarketEuro);
      const euroDec = totalBudgetEuroToPrismaDecimal(euroIn);
      const pctDec = budgetSharePercentFromEuroDecimal(euroDec, marketD);
      await prisma.workItem.update({
        where: { id: workItemId },
        data: {
          budgetShareOfMarketPercent: pctDec,
          totalBudgetEuro: euroDec,
        },
      });
      return NextResponse.json({ ok: true });
    }

    const mi = monthIndex!;
    if (mi > project.forecastMonthCount) {
      return NextResponse.json({ error: "Mois hors période du chantier." }, { status: 400 });
    }
    const projectMonth = await prisma.projectMonth.findFirst({
      where: { projectId, monthIndex: mi },
      select: { id: true },
    });
    if (!projectMonth) {
      return NextResponse.json({ error: "Mois projet introuvable." }, { status: 404 });
    }
    const projectMonthId = projectMonth.id;

    if (field === "prevPct") {
      const [totalBudget, cumBefore] = await Promise.all([
        getTotalConstructionBudgetEuro(projectId),
        getCumulativePlannedEuroBeforeMonth(projectId, mi),
      ]);
      if (isForecastLockedByPriorCumulative(cumBefore, totalBudget)) {
        return NextResponse.json(
          {
            error:
              "Prévisionnel bloqué : le cumul des mois précédents atteint déjà 100 % du budget travaux.",
          },
          { status: 400 },
        );
      }
      const pct = clampPercent(value);
      await prisma.workItemMonthlyPlan.upsert({
        where: { workItemId_projectMonthId: { workItemId, projectMonthId } },
        create: {
          workItemId,
          projectMonthId,
          forecastCompletionPercent: dec(pct),
          provenance: "MANUAL",
        },
        update: {
          forecastCompletionPercent: dec(pct),
          provenance: "MANUAL",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (field === "prevEuro") {
      const [constructionBudget, cumBefore] = await Promise.all([
        getTotalConstructionBudgetEuro(projectId),
        getCumulativePlannedEuroBeforeMonth(projectId, mi),
      ]);
      if (isForecastLockedByPriorCumulative(cumBefore, constructionBudget)) {
        return NextResponse.json(
          {
            error:
              "Prévisionnel bloqué : le cumul des mois précédents atteint déjà 100 % du budget travaux.",
          },
          { status: 400 },
        );
      }
      if (totalBudgetEuro <= 0) {
        return NextResponse.json({
          error: "Budget ligne nul : aucun budget travaux sur cette ligne.",
        }, { status: 400 });
      }
      const euroIn = roundEuro2(value);
      const pct = clampPercentRounded((euroIn / totalBudgetEuro) * 100);
      await prisma.workItemMonthlyPlan.upsert({
        where: { workItemId_projectMonthId: { workItemId, projectMonthId } },
        create: {
          workItemId,
          projectMonthId,
          forecastCompletionPercent: dec(pct),
          provenance: "MANUAL",
        },
        update: {
          forecastCompletionPercent: dec(pct),
          provenance: "MANUAL",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (field === "actPct") {
      const pct = clampPercentRounded(value);
      const supplier = roundEuro2((pct / 100) * totalBudgetEuro);
      if (supplier < 0 || supplier > 1e15) {
        return NextResponse.json({ error: "Montant calculé invalide." }, { status: 400 });
      }
      await prisma.workItemMonthlyActual.upsert({
        where: { workItemId_projectMonthId: { workItemId, projectMonthId } },
        create: {
          workItemId,
          projectMonthId,
          actualSupplierCostEuro: dec(supplier),
          actualClientInvoicedExVatEuro: dec(0),
          advanceAmortizationEuro: dec(0),
          acompteStEuro: dec(0),
          provenance: "MANUAL",
        },
        update: {
          actualSupplierCostEuro: dec(supplier),
          provenance: "MANUAL",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (field === "actEuro") {
      if (value < 0 || value > 1e15) {
        return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
      }
      const euroIn = roundEuro2(value);
      await prisma.workItemMonthlyActual.upsert({
        where: { workItemId_projectMonthId: { workItemId, projectMonthId } },
        create: {
          workItemId,
          projectMonthId,
          actualSupplierCostEuro: dec(euroIn),
          actualClientInvoicedExVatEuro: dec(0),
          advanceAmortizationEuro: dec(0),
          acompteStEuro: dec(0),
          provenance: "MANUAL",
        },
        update: {
          actualSupplierCostEuro: dec(euroIn),
          provenance: "MANUAL",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (field === "acompte") {
      if (value < 0 || value > 1e15) {
        return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
      }
      const euroIn = roundEuro2(value);
      await prisma.workItemMonthlyActual.upsert({
        where: { workItemId_projectMonthId: { workItemId, projectMonthId } },
        create: {
          workItemId,
          projectMonthId,
          actualSupplierCostEuro: dec(0),
          actualClientInvoicedExVatEuro: dec(0),
          advanceAmortizationEuro: dec(euroIn),
          acompteStEuro: dec(0),
          provenance: "MANUAL",
        },
        update: {
          advanceAmortizationEuro: dec(euroIn),
          provenance: "MANUAL",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (field === "acompteSt") {
      if (value < 0 || value > 1e15) {
        return NextResponse.json({ error: "Montant invalide." }, { status: 400 });
      }
      const euroIn = roundEuro2(value);
      await prisma.workItemMonthlyActual.upsert({
        where: { workItemId_projectMonthId: { workItemId, projectMonthId } },
        create: {
          workItemId,
          projectMonthId,
          actualSupplierCostEuro: dec(0),
          actualClientInvoicedExVatEuro: dec(0),
          advanceAmortizationEuro: dec(0),
          acompteStEuro: dec(euroIn),
          provenance: "MANUAL",
        },
        update: {
          acompteStEuro: dec(euroIn),
          provenance: "MANUAL",
        },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Champ non pris en charge." }, { status: 400 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(prismaErrorPayload(e), { status: 503 });
  }
}
