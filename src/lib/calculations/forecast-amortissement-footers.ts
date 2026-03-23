import type { WorkItemDashboardNode } from "@/lib/domain/project-dashboard";
import { roundEuro2 } from "@/lib/formatters/money";
import type { MonthCellRollup } from "@/lib/calculations/row-rollup";
import {
  BILLING_INFO_ACOMPTE_PCT_CODE,
  BILLING_INFO_APRES_ACOMPTE_CODE,
} from "@/lib/projects/billing-info-line";

function nodeHasChildren(nodeId: string, nodes: WorkItemDashboardNode[]): boolean {
  return nodes.some((n) => n.parentId === nodeId);
}

/** Aligné sur `hasOnlyBillingChildren` (tree-utils) : uniquement des lignes info facturation sous ce nœud. */
function hasOnlyBillingChildren(nodeId: string, nodes: WorkItemDashboardNode[]): boolean {
  const kids = nodes.filter((n) => n.parentId === nodeId);
  if (kids.length === 0) return false;
  return kids.every((k) => k.rowKind === "BILLING_INFO");
}

/**
 * Somme des Prév. € du mois sur **tous** les ouvrages du chantier (pas seulement les lignes dépliées).
 * — Feuilles ouvrage + sous-ouvrages n’ayant **que** des lignes info facturation en dessous (prév. € de la ligne elle-même).
 * Hors parents avec enfants ouvrage (déjà couverts par les feuilles), hors ligne avance, hors info facturation, hors placeholders.
 */
export function sumAvantAmortissementPlannedEuro(
  workItems: WorkItemDashboardNode[],
  rollup: Map<string, Map<number, MonthCellRollup>>,
  monthIndex: number,
): number {
  let s = 0;
  for (const row of workItems) {
    const cell = rollup.get(row.id)?.get(monthIndex);
    if (!cell) continue;
    if (row.id === "wi-advance") continue;
    if (row.rowKind === "BILLING_INFO") continue;
    if (row.rowKind === "PLACEHOLDER") continue;

    if (nodeHasChildren(row.id, workItems)) {
      if (!hasOnlyBillingChildren(row.id, workItems)) continue;
    }
    s += cell.plannedBudgetEuro;
  }
  return roundEuro2(s);
}

/**
 * Somme sur **tous** les sous-ouvrages (même périmètre que l’avant).
 * — Sans lignes facturation sous le sous-ouvrage : si `acompteStEuro` &gt; 0 sur la feuille, on prend
 *   l’acompte, sinon le prévisionnel ouvrage.
 * — Avec **acompte** + **« A facturer après acompte »** : on ne prend **pas** le prév. € agrégé du sous-ouvrage
 *   ni la part acompte (ligne Acompte) ; uniquement **Prév. €** de **« A facturer après acompte »**
 *   (ex. 7 k€ + prév. d’un autre sous-ouvrage sans acompte ex. 8–9 k€).
 */
export function sumApresAmortissementEuro(
  workItems: WorkItemDashboardNode[],
  rollup: Map<string, Map<number, MonthCellRollup>>,
  monthIndex: number,
): number {
  let s = 0;
  for (const row of workItems) {
    if (row.id === "wi-advance") continue;
    if (row.rowKind === "BILLING_INFO") continue;
    if (row.rowKind === "PLACEHOLDER") continue;

    if (nodeHasChildren(row.id, workItems)) {
      if (!hasOnlyBillingChildren(row.id, workItems)) continue;
    }

    const cell = rollup.get(row.id)?.get(monthIndex);
    if (!cell) continue;

    const kids = workItems.filter((n) => n.parentId === row.id);
    const acompteNode = kids.find((c) => c.code === BILLING_INFO_ACOMPTE_PCT_CODE);
    const apresNode = kids.find((c) => c.code === BILLING_INFO_APRES_ACOMPTE_CODE);

    if (acompteNode != null && apresNode != null) {
      const apresCell = rollup.get(apresNode.id)?.get(monthIndex);
      if (apresCell) {
        s += apresCell.plannedBudgetEuro ?? 0;
        continue;
      }
    }

    s += cell.acompteStEuro > 0 ? cell.acompteStEuro : cell.plannedBudgetEuro;
  }
  return roundEuro2(s);
}
