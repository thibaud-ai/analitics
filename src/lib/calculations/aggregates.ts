import { computePlannedBudgetEuro } from "./planned-budget";
import { computeCostVarianceEuro } from "./variance";
import { computeRemainingToInvoiceLineEuro } from "./remaining-to-invoice";
import type { WorkItemDashboardNode } from "@/lib/domain/project-dashboard";

export interface LeafRollupMonth {
  plannedBudgetEuro: number;
  actualSupplierCostEuro: number;
  actualClientInvoicedExVatEuro: number;
  advanceAmortizationEuro: number;
  costVarianceEuro: number;
}

function isLeaf(node: WorkItemDashboardNode, byParent: Map<string | null, WorkItemDashboardNode[]>) {
  const kids = byParent.get(node.id) ?? [];
  return kids.length === 0;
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

/** Lignes feuille (sous-ouvrages sans enfants). */
export function getLeafWorkItems(nodes: WorkItemDashboardNode[]): WorkItemDashboardNode[] {
  const byParent = buildChildrenByParent(nodes);
  return nodes.filter((n) => n.rowKind !== "PLACEHOLDER" && isLeaf(n, byParent));
}

export function sumLeafBudgetEuro(nodes: WorkItemDashboardNode[]): number {
  return getLeafWorkItems(nodes).reduce((s, n) => s + n.totalBudgetEuro, 0);
}

/** Agrégation mensuelle sur les seules feuilles (évite double comptage parents). */
export function aggregateLeafMonths(
  nodes: WorkItemDashboardNode[],
  monthIndices: readonly number[],
): Map<number, LeafRollupMonth> {
  const leaves = getLeafWorkItems(nodes);
  const out = new Map<number, LeafRollupMonth>();
  for (const m of monthIndices) {
    let planned = 0;
    let sup = 0;
    let cli = 0;
    let adv = 0;
    for (const w of leaves) {
      const cell = w.months[m];
      if (!cell) continue;
      planned += computePlannedBudgetEuro(cell.forecastCompletionPercent, w.totalBudgetEuro);
      sup += cell.actualSupplierCostEuro;
      cli += cell.actualClientInvoicedExVatEuro;
      adv += cell.advanceAmortizationEuro;
    }
    out.set(m, {
      plannedBudgetEuro: planned,
      actualSupplierCostEuro: sup,
      actualClientInvoicedExVatEuro: cli,
      advanceAmortizationEuro: adv,
      costVarianceEuro: computeCostVarianceEuro(planned, sup),
    });
  }
  return out;
}

export function cumulativeClientInvoicedThroughMonth(
  node: WorkItemDashboardNode,
  upToMonthIndexInclusive: number,
): number {
  let s = 0;
  for (let m = 1; m <= upToMonthIndexInclusive; m++) {
    s += node.months[m]?.actualClientInvoicedExVatEuro ?? 0;
  }
  return s;
}

export function cumulativeSupplierCostThroughMonth(
  node: WorkItemDashboardNode,
  upToMonthIndexInclusive: number,
): number {
  let s = 0;
  for (let m = 1; m <= upToMonthIndexInclusive; m++) {
    s += node.months[m]?.actualSupplierCostEuro ?? 0;
  }
  return s;
}

export function remainingToInvoiceAtMonthEnd(
  node: WorkItemDashboardNode,
  monthIndex: number,
): number {
  const cum = cumulativeClientInvoicedThroughMonth(node, monthIndex);
  return computeRemainingToInvoiceLineEuro(node.totalBudgetEuro, cum);
}

/** Ordre d’affichage profondeur d’abord (parent puis enfants). */
export function flattenWorkItemsForDisplay(nodes: WorkItemDashboardNode[]): WorkItemDashboardNode[] {
  const byParent = buildChildrenByParent(nodes);
  const roots = byParent.get(null) ?? [];
  roots.sort((a, b) => a.sortOrder - b.sortOrder);
  const out: WorkItemDashboardNode[] = [];
  function walk(n: WorkItemDashboardNode, depth: number) {
    out.push(n);
    const kids = byParent.get(n.id) ?? [];
    for (const c of kids) walk(c, depth + 1);
  }
  for (const r of roots) walk(r, 0);
  return out;
}

export function depthOf(nodeId: string, nodes: WorkItemDashboardNode[]): number {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let d = 0;
  let cur: WorkItemDashboardNode | undefined = byId.get(nodeId);
  while (cur?.parentId) {
    d += 1;
    cur = byId.get(cur.parentId);
  }
  return d;
}
