import type {
  ProjectFinancialFrame,
  ProjectSyncDisplayState,
  WorkItemDashboardNode,
} from "@/lib/domain/project-dashboard";
import { roundPercentHundred } from "@/lib/formatters/money";

const M = 6;
const DEMO_MARKET = 1_500_000;

function shareOfMarket(euro: number): number {
  return roundPercentHundred((euro / DEMO_MARKET) * 100);
}

function monthCell(
  forecast: number,
  supplier: number,
  client: number,
  amort: number,
): import("@/lib/domain/project-dashboard").WorkItemMonthInput {
  return {
    forecastCompletionPercent: forecast,
    actualSupplierCostEuro: supplier,
    actualClientInvoicedExVatEuro: client,
    advanceAmortizationEuro: amort,
    acompteStEuro: 0,
    forecastProvenance: "EDITABLE",
    actualProvenance: "IMPORTED",
  };
}

function fillMonths(
  pairs: [number, number, number, number][],
): Record<number, import("@/lib/domain/project-dashboard").WorkItemMonthInput> {
  const rec: Record<number, import("@/lib/domain/project-dashboard").WorkItemMonthInput> = {};
  for (let i = 0; i < M; i++) {
    const [f, s, c, a] = pairs[i] ?? [0, 0, 0, 0];
    rec[i + 1] = monthCell(f, s, c, a);
  }
  return rec;
}

const zeroMonth: [number, number, number, number] = [0, 0, 0, 0];

/** Jeu de démo — 6 mois : 2 ouvrages (lots) × 2 sous-ouvrages feuilles. */
export const demoResidenceChevinFrame: ProjectFinancialFrame = {
  name: "Résidence Chevin",
  clientName: "Promotion Alpes Habitat",
  startDateIso: "2024-10-01",
  forecastMonthCount: M,
  monthlyClientBillingEuro: 210_000,
  additionalWorksEuro: 45_000,
  totalMarketEuro: DEMO_MARKET,
  startingAdvanceEuro: 180_000,
  totalBillableExVatEuro: 1_380_000,
};

export const demoResidenceChevinSync: ProjectSyncDisplayState = {
  status: "SUCCESS",
  lastSuccessAtIso: new Date("2025-03-05T06:42:00.000Z").toISOString(),
  lastErrorMessage: null,
};

export const demoResidenceChevinWorkItems: WorkItemDashboardNode[] = [
  {
    id: "wi-lot-a",
    parentId: null,
    title: "1. Terrassements & fondations",
    code: "TER",
    sortOrder: 10,
    totalBudgetEuro: 200_000,
    budgetShareOfMarketPercent: shareOfMarket(200_000),
    rowKind: "PARENT",
    months: fillMonths([zeroMonth, zeroMonth, zeroMonth, zeroMonth, zeroMonth, zeroMonth]),
  },
  {
    id: "wi-lot-a-1",
    parentId: "wi-lot-a",
    title: "Terrassements",
    code: "TER-01",
    sortOrder: 1,
    totalBudgetEuro: 100_000,
    budgetShareOfMarketPercent: shareOfMarket(100_000),
    rowKind: "CHILD",
    months: fillMonths([
      [20, 20_000, 17_500, 0],
      [30, 27_000, 24_000, 0],
      [25, 24_000, 21_000, 0],
      [15, 14_000, 12_000, 0],
      [10, 9_000, 8_000, 0],
      [0, 0, 0, 0],
    ]),
  },
  {
    id: "wi-lot-a-2",
    parentId: "wi-lot-a",
    title: "Fondations",
    code: "TER-02",
    sortOrder: 2,
    totalBudgetEuro: 100_000,
    budgetShareOfMarketPercent: shareOfMarket(100_000),
    rowKind: "CHILD",
    months: fillMonths([
      [20, 20_000, 17_500, 0],
      [30, 27_000, 24_000, 0],
      [25, 24_000, 21_000, 0],
      [15, 14_000, 12_000, 0],
      [10, 9_000, 8_000, 0],
      [0, 0, 0, 0],
    ]),
  },
  {
    id: "wi-lot-b",
    parentId: null,
    title: "2. Gros œuvre",
    code: "STR",
    sortOrder: 20,
    totalBudgetEuro: 200_000,
    budgetShareOfMarketPercent: shareOfMarket(200_000),
    rowKind: "PARENT",
    months: fillMonths([zeroMonth, zeroMonth, zeroMonth, zeroMonth, zeroMonth, zeroMonth]),
  },
  {
    id: "wi-lot-b-1",
    parentId: "wi-lot-b",
    title: "Béton armé",
    code: "STR-01",
    sortOrder: 1,
    totalBudgetEuro: 100_000,
    budgetShareOfMarketPercent: shareOfMarket(100_000),
    rowKind: "CHILD",
    months: fillMonths([
      [10, 9_000, 10_000, 0],
      [22, 21_000, 22_000, 0],
      [28, 27_000, 26_000, 0],
      [18, 17_000, 18_000, 0],
      [12, 11_000, 12_000, 0],
      [8, 7_000, 7_500, 0],
    ]),
  },
  {
    id: "wi-lot-b-2",
    parentId: "wi-lot-b",
    title: "Maçonnerie",
    code: "STR-02",
    sortOrder: 2,
    totalBudgetEuro: 100_000,
    budgetShareOfMarketPercent: shareOfMarket(100_000),
    rowKind: "CHILD",
    months: fillMonths([
      [10, 9_000, 10_000, 0],
      [22, 21_000, 22_000, 0],
      [28, 27_000, 26_000, 0],
      [18, 17_000, 18_000, 0],
      [12, 11_000, 12_000, 0],
      [8, 7_000, 7_500, 0],
    ]),
  },
];

/** Correspondance codes métiers → IDs internes (démo sync). */
export const demoCodeToWorkItemId: Record<string, string> = {
  TER: "wi-lot-a",
  "TER-01": "wi-lot-a-1",
  "TER-02": "wi-lot-a-2",
  STR: "wi-lot-b",
  "STR-01": "wi-lot-b-1",
  "STR-02": "wi-lot-b-2",
};
