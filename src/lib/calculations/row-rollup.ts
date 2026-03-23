import { computePlannedBudgetEuro } from "./planned-budget";
import { cumulativeClientInvoicedThroughMonth } from "./aggregates";
import { computeRemainingToInvoiceLineEuro } from "./remaining-to-invoice";
import type { WorkItemDashboardNode } from "@/lib/domain/project-dashboard";
import { roundEuro2 } from "@/lib/formatters/money";
import {
  BILLING_INFO_ACOMPTE_PCT_CODE,
  BILLING_INFO_APRES_ACOMPTE_CODE,
} from "@/lib/projects/billing-info-line";

export interface MonthCellRollup {
  plannedBudgetEuro: number;
  actualSupplierCostEuro: number;
  actualClientInvoicedExVatEuro: number;
  advanceAmortizationEuro: number;
  acompteStEuro: number;
}

function buildChildrenByParent(nodes: WorkItemDashboardNode[]) {
  const map = new Map<string | null, WorkItemDashboardNode[]>();
  for (const n of nodes) {
    const k = n.parentId;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(n);
  }
  for (const [, arr] of map) arr.sort((a, b) => a.sortOrder - b.sortOrder);
  return map;
}

function emptyRollup(): MonthCellRollup {
  return {
    plannedBudgetEuro: 0,
    actualSupplierCostEuro: 0,
    actualClientInvoicedExVatEuro: 0,
    advanceAmortizationEuro: 0,
    acompteStEuro: 0,
  };
}

function addRollup(a: MonthCellRollup, b: MonthCellRollup): MonthCellRollup {
  return {
    plannedBudgetEuro: a.plannedBudgetEuro + b.plannedBudgetEuro,
    actualSupplierCostEuro: a.actualSupplierCostEuro + b.actualSupplierCostEuro,
    actualClientInvoicedExVatEuro: a.actualClientInvoicedExVatEuro + b.actualClientInvoicedExVatEuro,
    advanceAmortizationEuro: a.advanceAmortizationEuro + b.advanceAmortizationEuro,
    acompteStEuro: a.acompteStEuro + b.acompteStEuro,
  };
}

function isConstructionRow(row: WorkItemDashboardNode): boolean {
  return row.rowKind !== "PLACEHOLDER" && row.rowKind !== "BILLING_INFO";
}

function computeDepthById(nodes: WorkItemDashboardNode[]): Map<string, number> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const memo = new Map<string, number>();
  function depth(id: string): number {
    const hit = memo.get(id);
    if (hit != null) return hit;
    const n = byId.get(id);
    if (!n || n.parentId == null) {
      memo.set(id, 0);
      return 0;
    }
    const d = depth(n.parentId) + 1;
    memo.set(id, d);
    return d;
  }
  for (const n of nodes) depth(n.id);
  return memo;
}

/** Feuille : montants directs ; parent : somme des enfants (récursif). */
export function buildRollupByNodeAndMonth(
  nodes: WorkItemDashboardNode[],
  monthIndices: readonly number[],
): Map<string, Map<number, MonthCellRollup>> {
  const byParent = buildChildrenByParent(nodes);
  const memo = new Map<string, Map<number, MonthCellRollup>>();

  function cellForNodeMonth(node: WorkItemDashboardNode, m: number): MonthCellRollup {
    const kids = byParent.get(node.id) ?? [];
    const nonPlaceholder = kids.filter((c) => c.rowKind !== "PLACEHOLDER");
    if (nonPlaceholder.length > 0) {
      const constructionKids = nonPlaceholder.filter((c) => c.rowKind !== "BILLING_INFO");
      if (constructionKids.length > 0) {
        return constructionKids.reduce((acc, c) => addRollup(acc, cellForNodeMonth(c, m)), emptyRollup());
      }
      /** Sous-ouvrage : uniquement des lignes info facturation en dessous — prévi € de la ligne ouvrage elle-même. */
      const raw = node.months[m];
      if (!raw) return emptyRollup();
      return {
        plannedBudgetEuro: computePlannedBudgetEuro(raw.forecastCompletionPercent, node.totalBudgetEuro),
        actualSupplierCostEuro: raw.actualSupplierCostEuro,
        actualClientInvoicedExVatEuro: raw.actualClientInvoicedExVatEuro,
        advanceAmortizationEuro: raw.advanceAmortizationEuro,
        acompteStEuro: raw.acompteStEuro,
      };
    }
    if (node.rowKind === "PLACEHOLDER") return emptyRollup();
    const raw = node.months[m];
    if (!raw) return emptyRollup();
    return {
      plannedBudgetEuro: computePlannedBudgetEuro(raw.forecastCompletionPercent, node.totalBudgetEuro),
      actualSupplierCostEuro: raw.actualSupplierCostEuro,
      actualClientInvoicedExVatEuro: raw.actualClientInvoicedExVatEuro,
      advanceAmortizationEuro: raw.advanceAmortizationEuro,
      acompteStEuro: raw.acompteStEuro,
    };
  }

  for (const n of nodes) {
    const perM = new Map<number, MonthCellRollup>();
    for (const m of monthIndices) {
      perM.set(m, cellForNodeMonth(n, m));
    }
    memo.set(n.id, perM);
  }

  const depthById = computeDepthById(nodes);
  const sortedByDepthDesc = [...nodes].sort(
    (a, b) => (depthById.get(b.id) ?? 0) - (depthById.get(a.id) ?? 0),
  );
  for (const n of sortedByDepthDesc) {
    const kids = byParent.get(n.id) ?? [];
    if (kids.length === 0) continue;
    const filtered = kids.filter((c) => c.rowKind !== "PLACEHOLDER");
    if (filtered.length === 0) continue;

    const constructionKids = filtered.filter((c) => c.rowKind !== "BILLING_INFO");
    const billingKids = filtered.filter((c) => c.rowKind === "BILLING_INFO");

    for (const m of monthIndices) {
      let sum = emptyRollup();
      if (constructionKids.length > 0) {
        sum = filtered.reduce((acc, c) => addRollup(acc, memo.get(c.id)!.get(m)!), emptyRollup());
      } else if (billingKids.length > 0) {
        const raw = n.months[m];
        if (raw && n.rowKind !== "PLACEHOLDER") {
          sum = addRollup(sum, {
            plannedBudgetEuro: computePlannedBudgetEuro(raw.forecastCompletionPercent, n.totalBudgetEuro),
            actualSupplierCostEuro: raw.actualSupplierCostEuro,
            actualClientInvoicedExVatEuro: raw.actualClientInvoicedExVatEuro,
            advanceAmortizationEuro: raw.advanceAmortizationEuro,
            acompteStEuro: raw.acompteStEuro,
          });
        }
        for (const c of billingKids) {
          sum = addRollup(sum, memo.get(c.id)!.get(m)!);
        }
      } else {
        sum = filtered.reduce((acc, c) => addRollup(acc, memo.get(c.id)!.get(m)!), emptyRollup());
      }
      memo.get(n.id)!.set(m, sum);
    }
  }

  /**
   * Lignes facturation **après** l’agrégation parents : le `memo` du sous-ouvrage a pu être écrasé
   * par la somme (ligne + acompte + après). On recalcule acompte / après à partir des **données source**
   * du parent pour « Prév. € après » = Prév. € sous-ouvrage − Prév. € acompte.
   */
  for (const parentId of byParent.keys()) {
    if (parentId == null) continue;
    const kids = byParent.get(parentId) ?? [];
    const acompteNode = kids.find((c) => c.code === BILLING_INFO_ACOMPTE_PCT_CODE);
    const apresNode = kids.find((c) => c.code === BILLING_INFO_APRES_ACOMPTE_CODE);
    if (!acompteNode && !apresNode) continue;

    const construction = kids.filter(isConstructionRow);
    const parentWorkItem = nodes.find((n) => n.id === parentId);
    for (const m of monthIndices) {
      let sumPrev = 0;
      let sumBudget = 0;
      for (const c of construction) {
        sumBudget += c.totalBudgetEuro;
        sumPrev += memo.get(c.id)?.get(m)?.plannedBudgetEuro ?? 0;
      }
      if (construction.length === 0) {
        if (parentWorkItem && isConstructionRow(parentWorkItem)) {
          sumBudget = parentWorkItem.totalBudgetEuro;
          sumPrev = computePlannedBudgetEuro(
            parentWorkItem.months[m]?.forecastCompletionPercent ?? 0,
            parentWorkItem.totalBudgetEuro,
          );
        }
      }
      const ratio = sumBudget > 0 ? sumPrev / sumBudget : 0;

      if (acompteNode) {
        const st = acompteNode.months[m]?.acompteStEuro ?? 0;
        const planned = roundEuro2(st * ratio);
        const cell = memo.get(acompteNode.id)?.get(m);
        if (cell) memo.get(acompteNode.id)!.set(m, { ...cell, plannedBudgetEuro: planned });
      }
      if (apresNode) {
        const prevSousOuvrage = parentWorkItem && isConstructionRow(parentWorkItem) ? sumPrev : 0;
        const prevAcompte = acompteNode
          ? (memo.get(acompteNode.id)?.get(m)?.plannedBudgetEuro ?? 0)
          : 0;
        const plannedAprès = roundEuro2(Math.max(0, prevSousOuvrage - prevAcompte));
        const cell = memo.get(apresNode.id)?.get(m);
        if (cell) memo.get(apresNode.id)!.set(m, { ...cell, plannedBudgetEuro: plannedAprès });
      }
    }
  }

  return memo;
}

export function subtreeTotalBudgetEuro(nodeId: string, nodes: WorkItemDashboardNode[]): number {
  const byParent = buildChildrenByParent(nodes);
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return 0;
  const kids = byParent.get(nodeId) ?? [];
  if (kids.length === 0) return node.totalBudgetEuro;
  const nonPlaceholder = kids.filter((c) => c.rowKind !== "PLACEHOLDER");
  const constructionKids = nonPlaceholder.filter((c) => c.rowKind !== "BILLING_INFO");
  if (nonPlaceholder.length > 0 && constructionKids.length === 0) {
    return node.totalBudgetEuro;
  }
  return kids.reduce((s, c) => s + subtreeTotalBudgetEuro(c.id, nodes), 0);
}

/** Reste à facturer fin de mois : feuille = formule ligne ; parent = somme sous-arbre. */
export function buildRemainingByNodeAndMonth(
  nodes: WorkItemDashboardNode[],
  monthIndices: readonly number[],
): Map<string, Map<number, number>> {
  const byParent = buildChildrenByParent(nodes);
  const memo = new Map<string, Map<number, number>>();

  function remainingFor(node: WorkItemDashboardNode, m: number): number {
    const kids = byParent.get(node.id) ?? [];
    const nonPlaceholder = kids.filter((c) => c.rowKind !== "PLACEHOLDER");
    if (nonPlaceholder.length > 0) {
      const constructionKids = nonPlaceholder.filter((c) => c.rowKind !== "BILLING_INFO");
      if (constructionKids.length > 0) {
        return nonPlaceholder.reduce((s, c) => s + remainingFor(c, m), 0);
      }
    }
    if (node.rowKind === "PLACEHOLDER") return 0;
    const cum = cumulativeClientInvoicedThroughMonth(node, m);
    return computeRemainingToInvoiceLineEuro(node.totalBudgetEuro, cum);
  }

  for (const n of nodes) {
    const perM = new Map<number, number>();
    for (const m of monthIndices) {
      perM.set(m, remainingFor(n, m));
    }
    memo.set(n.id, perM);
  }
  return memo;
}
