import type { DataProvenanceKind } from "./data-provenance";

/** Paramètres de cadrage chantier (écran pilotage). */
export interface ProjectFinancialFrame {
  name: string;
  clientName: string;
  startDateIso: string;
  forecastMonthCount: number;
  monthlyClientBillingEuro: number;
  additionalWorksEuro: number;
  totalMarketEuro: number;
  startingAdvanceEuro: number;
  totalBillableExVatEuro: number;
}

export interface ProjectMonthDefinition {
  monthIndex: number;
  /** Libellé court type "Mois 1 (févr. 2025)" */
  label: string;
  periodStartIso: string;
}

/** Valeurs saisies / importées pour une ligne et un mois. */
export interface WorkItemMonthInput {
  forecastCompletionPercent: number;
  actualSupplierCostEuro: number;
  actualClientInvoicedExVatEuro: number;
  advanceAmortizationEuro: number;
  /** Acompte sous-traitant (€) */
  acompteStEuro: number;
  forecastProvenance: DataProvenanceKind;
  actualProvenance: DataProvenanceKind;
}

export type WorkItemRowKind = "PARENT" | "CHILD" | "PLACEHOLDER" | "BILLING_INFO";

export interface WorkItemDashboardNode {
  id: string;
  parentId: string | null;
  title: string;
  code?: string;
  sortOrder: number;
  totalBudgetEuro: number;
  /** Part du total marché chantier (0–100 %) — saisie feuilles ; € dérivés. */
  budgetShareOfMarketPercent: number;
  rowKind: WorkItemRowKind;
  /** Message si ligne placeholder (ex. travaux planifiés plus tard). */
  placeholderNote?: string;
  /** Mois à partir duquel la ligne est « active » (1-based), sinon toujours. */
  activeFromMonthIndex?: number;
  months: Record<number, WorkItemMonthInput>;
}

export interface ProjectSyncDisplayState {
  status: "PENDING" | "SUCCESS" | "ERROR";
  lastSuccessAtIso: string | null;
  lastErrorMessage: string | null;
}
