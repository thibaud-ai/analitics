import type { WorkItemDashboardNode } from "@/lib/domain/project-dashboard";
import { BILLING_INFO_ACOMPTE_PCT_CODE } from "@/lib/projects/billing-info-line";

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

export function nodeHasChildren(nodeId: string, nodes: WorkItemDashboardNode[]): boolean {
  return nodes.some((n) => n.parentId === nodeId);
}

/** Tous les ids de lignes « Acompte » dans le sous-arbre de `nodeId` (non récursif sur le nœud lui-même). */
export function descendantAcompteBillingLineIds(nodeId: string, nodes: WorkItemDashboardNode[]): string[] {
  const byParent = buildChildrenByParent(nodes);
  const ids: string[] = [];
  function walk(id: string) {
    for (const c of byParent.get(id) ?? []) {
      if (c.code === BILLING_INFO_ACOMPTE_PCT_CODE) ids.push(c.id);
      walk(c.id);
    }
  }
  walk(nodeId);
  return ids;
}

/** Tous les enfants sont des lignes information de facturation (ajout d’une autre paire possible). */
export function hasOnlyBillingChildren(nodeId: string, nodes: WorkItemDashboardNode[]): boolean {
  const kids = nodes.filter((n) => n.parentId === nodeId);
  if (kids.length === 0) return false;
  return kids.every((k) => k.rowKind === "BILLING_INFO");
}

/**
 * Ligne où le bouton « + » info facturation doit apparaître : **sous-ouvrage** (CHILD rattaché à un lot),
 * jamais le lot parent (`PARENT`). Pas de sous-ouvrage en dessous, ou uniquement des lignes info facturation.
 */
export function isBillingInfoAddTargetRow(row: WorkItemDashboardNode, nodes: WorkItemDashboardNode[]): boolean {
  if (row.rowKind !== "CHILD" || row.id === "wi-advance" || row.parentId == null) return false;
  const hasCh = nodeHasChildren(row.id, nodes);
  if (!hasCh) return true;
  return hasOnlyBillingChildren(row.id, nodes);
}

/** Parcours profondeur d’abord ; enfants masqués si parent replié. */
export function flattenWorkItemsRespectingCollapse(
  nodes: WorkItemDashboardNode[],
  collapsedIds: Set<string>,
): WorkItemDashboardNode[] {
  const byParent = buildChildrenByParent(nodes);
  const roots = byParent.get(null) ?? [];
  const out: WorkItemDashboardNode[] = [];
  function walk(n: WorkItemDashboardNode) {
    out.push(n);
    if (collapsedIds.has(n.id)) return;
    const kids = byParent.get(n.id) ?? [];
    for (const c of kids) walk(c);
  }
  for (const r of roots) walk(r);
  return out;
}

/** Tous les nœuds qui ont au moins un enfant (pour replier toute la hiérarchie). */
export function getWorkItemIdsWithChildren(nodes: WorkItemDashboardNode[]): string[] {
  return nodes.filter((n) => nodeHasChildren(n.id, nodes)).map((n) => n.id);
}

export function depthOfNode(nodeId: string, nodes: WorkItemDashboardNode[]): number {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let d = 0;
  let cur = byId.get(nodeId);
  while (cur?.parentId) {
    d += 1;
    cur = byId.get(cur.parentId);
  }
  return d;
}
