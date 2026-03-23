"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Building2,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Folder,
  Hammer,
  Home,
  Landmark,
  LandPlot,
  Paintbrush,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Users,
} from "lucide-react";
import type {
  ProjectFinancialFrame,
  ProjectMonthDefinition,
  WorkItemDashboardNode,
  WorkItemRowKind,
} from "@/lib/domain/project-dashboard";
import { buildProjectMonthDefinitions } from "@/lib/dates/project-months";
import { computeCostVarianceEuro } from "@/lib/calculations/variance";
import { aggregateLeafMonths, type LeafRollupMonth } from "@/lib/calculations/aggregates";
import { htVersTtc, rgSurTtc, sommeEncaisserTtc } from "@/lib/calculations/client-cashflow";
import { computeDashboardKpis, getConstructionLeaves } from "@/lib/calculations/dashboard-kpis";
import { computeMonthlySupplierShareRatios } from "@/lib/calculations/monthly-footers";
import {
  sumApresAmortissementEuro,
  sumAvantAmortissementPlannedEuro,
} from "@/lib/calculations/forecast-amortissement-footers";
import { buildRollupByNodeAndMonth, buildRemainingByNodeAndMonth, subtreeTotalBudgetEuro } from "@/lib/calculations/row-rollup";
import { CELL_AUDIT_FIELD_LABELS } from "@/lib/audit/cell-audit-field-labels";
import {
  formatEuroDigits,
  formatEuroReadable,
  marketSharePercentFromEuroLine,
  roundEuro2,
  roundPercentHundred,
} from "@/lib/formatters/money";
import { parseFrenchNumber } from "@/lib/formatters/parse-number";
import { formatCoefficient, formatHundredthAsPercent, formatHundredthPercentDigits } from "@/lib/formatters/percent";
import { cn } from "@/lib/utils";
import { demoCellAuditSeed } from "@/data/demo-cell-audit-seed";
import type { CellAuditMap } from "@/lib/audit/cell-audit-types";
import { makeAuditKey } from "@/lib/audit/cell-audit-types";
import { AuditedTableCell } from "@/components/projects/cell-audit-indicator";
import { CellAuditProvider, useCellAudit } from "@/features/projects/cell-audit-context";
import { useAppRole } from "@/features/auth/app-role-context";
import { AlteaConstructionLogo } from "@/components/brand/altea-construction-logo";
import { Button } from "@/components/ui/button";
import { SidebarUserFooter } from "@/components/layout/sidebar-user-footer";
import { AddBillingInfoDialog } from "@/features/projects/add-billing-info-dialog";
import { DeleteBillingInfoDialog } from "@/features/projects/delete-billing-info-dialog";
import {
  BILLING_INFO_ACOMPTE_PCT_CODE,
  BILLING_INFO_APRES_ACOMPTE_CODE,
} from "@/lib/projects/billing-info-line";
import { DeleteProjectDialog } from "@/features/projects/delete-project-dialog";
import { EditProjectDialog } from "@/features/projects/edit-project-dialog";
import { emptyMonthInput } from "@/lib/projects/zero-month-cells";
import {
  descendantAcompteBillingLineIds,
  flattenWorkItemsRespectingCollapse,
  depthOfNode,
  nodeHasChildren,
  getWorkItemIdsWithChildren,
  hasOnlyBillingChildren,
  isBillingInfoAddTargetRow,
} from "./tree-utils";

/** Sous-colonnes par mois (sans Acompte ST — à côté du budget ; sans colonne Acompte amort.). */
const MONTH_GROUP_COLS = 7;
/** Colonnes figées (px) : le reste du tableau se répartit sur l’espace disponible (grands écrans). */
const STICKY_WORK_W = 288;
const STICKY_BUDGET_W = 132;
const STICKY_ACOMPTE_ST_W = 112;
const STICKY_LEFT_BUDGET = STICKY_WORK_W;
const STICKY_LEFT_ACOMPTE_ST = STICKY_WORK_W + STICKY_BUDGET_W;
/** Bloc figé complet (ouvrage + budget + Acompte ST) — pour lignes caisse fusionnées. */
const STICKY_LEFT_BLOCK_W = STICKY_WORK_W + STICKY_BUDGET_W + STICKY_ACOMPTE_ST_W;
/** Largeur min. par sous-colonne mensuelle (évite l’écrasement et les chevauchements — ne pas utiliser table-fixed + w-full). */
const COL_MIN_PX = 100;

/** Hauteur cible de la ligne « mois » dans le thead (la 2e ligne utilise `stickyTopPx` mesuré). */
const HEADER_ROW1_H = "h-10 min-h-10 sm:h-12 sm:min-h-12";
/** Hauteur fixe des lignes cadrage marché figées — doit correspondre au pas dans `frameMarketSummaryRowTop`. */
const FRAME_SUMMARY_ROW_HEIGHT_PX = 40;
/** Fallback hauteur thead (px) avant mesure. */
const FRAME_MARKET_THEAD_FALLBACK_PX = 100;

function frameMarketSummaryRowTop(rowIndex: number, theadHeightPx: number): string {
  const base = theadHeightPx > 0 ? theadHeightPx : FRAME_MARKET_THEAD_FALLBACK_PX;
  return `calc(${base}px + ${rowIndex} * ${FRAME_SUMMARY_ROW_HEIGHT_PX}px)`;
}

/** Grille façon Airtable : traits légers zinc, séparateur de mois discret (violet). */
const gridBorder = "border-zinc-200";
const gridMonthStart = "border-l-2 border-l-violet-300/50";

/** Montants : compact mais lisible ; `align-top` évite les décalages verticaux entre colonnes. */
const cellNum =
  "max-w-none px-1.5 py-1.5 text-right align-top text-[0.78rem] leading-tight tracking-tight text-zinc-800 tabular-nums sm:px-2.5 sm:py-2 sm:text-[0.9375rem]";
const cellBorderL = cn("border-l", gridBorder);

/** Zones colonnes (pastel type Airtable : prév. / solde / réel). */
const ZONE_FORECAST = "text-violet-950";
const ZONE_SOLDE = "text-amber-950";
const ZONE_ACTUAL = "text-sky-900";
const cellNumForecast = cn(cellNum, ZONE_FORECAST);
/** Bordure gauche forte au début de chaque bloc mois (col. Prév. %). */
const cellNumForecastMonthStart = cn(cellNum, ZONE_FORECAST, gridMonthStart);
const cellNumForecastBorderL = cn(cellNum, ZONE_FORECAST, cellBorderL);
const cellNumSolde = cn(cellNum, ZONE_SOLDE);
const cellNumActual = cn(cellNum, ZONE_ACTUAL);

const DEMO_PROJECT_NAV = ["Chantier Alpha", "Chantier Bêta", "Chantier Gamma", "Chantier Delta", "Chantier Epsilon"] as const;

const SIDEBAR_COLLAPSED_LS = "buildtracker:sidebarCollapsed";

export type ProjectsNavProps = {
  projects: { id: string; name: string }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewProject: () => void;
};

function WorkPackageIcon({ rowId, title, rowKind }: { rowId: string; title: string; rowKind?: WorkItemRowKind }) {
  const t = title.toLowerCase();
  if (rowKind === "BILLING_INFO") return <Receipt className="size-4 shrink-0 text-violet-600" aria-hidden />;
  if (rowId === "wi-advance") return <Landmark className="size-4 shrink-0 text-zinc-500" aria-hidden />;
  if (rowId.includes("install") || t.includes("installation") || t.includes("chantier"))
    return <Hammer className="size-4 shrink-0 text-zinc-500" aria-hidden />;
  if (rowId.includes("earth") || t.includes("terrassement") || t.includes("fondation"))
    return <LandPlot className="size-4 shrink-0 text-zinc-500" aria-hidden />;
  if (rowId.includes("structure") || t.includes("gros") || t.includes("œuvre") || t.includes("béton") || t.includes("maçonnerie"))
    return <Building2 className="size-4 shrink-0 text-zinc-500" aria-hidden />;
  if (rowId.includes("finish") || t.includes("finition") || t.includes("menuiserie") || t.includes("peinture"))
    return <Paintbrush className="size-4 shrink-0 text-zinc-500" aria-hidden />;
  return <Home className="size-4 shrink-0 text-zinc-500" aria-hidden />;
}

/** Suffixe unité (€ ou %) — toujours visible à côté du chiffre. */
const UNIT_SUFFIX_CLASS =
  "shrink-0 font-medium text-zinc-500 text-[0.75em] leading-none tabular-nums";

function AmountEuro({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex w-full min-w-0 items-baseline justify-end gap-0.5", className)}>
      <span className="min-w-0 tabular-nums">{formatEuroDigits(value)}</span>
      <span className={UNIT_SUFFIX_CLASS} aria-hidden>
        €
      </span>
    </span>
  );
}

function AmountPercentHundred({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex w-full min-w-0 items-baseline justify-end gap-0.5", className)}>
      <span className="min-w-0 tabular-nums">{formatHundredthPercentDigits(value)}</span>
      <span className={UNIT_SUFFIX_CLASS} aria-hidden>
        %
      </span>
    </span>
  );
}

/** Affiche un pourcentage : `ratio` est une fraction type `Intl` (ex. 0,42 → 42 %), ou marge (budget/marché − 1). */
function AmountPercentRatio({ ratio, layout = "cell" }: { ratio: number | null; layout?: "cell" | "inline" }) {
  if (ratio === null || Number.isNaN(ratio)) return "—";
  const digits = (ratio * 100).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const inner = (
    <>
      <span className="tabular-nums">{digits}</span>
      <span className={UNIT_SUFFIX_CLASS} aria-hidden>
        %
      </span>
    </>
  );
  if (layout === "inline") {
    return <span className="inline-flex items-baseline gap-0.5">{inner}</span>;
  }
  return <span className="inline-flex w-full min-w-0 items-baseline justify-end gap-0.5">{inner}</span>;
}

/** Diff (€) — badges verts / rouges (maquette). */
function DiffCell({ value }: { value: number }) {
  const positive = value >= 0;
  const absVal = Math.abs(value);
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return (
    <div className="flex justify-end">
      <span
        className={cn(
          "inline-flex max-w-full items-baseline gap-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums tracking-tight",
          positive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800",
        )}
      >
        <span>
          {sign}
          {formatEuroDigits(absVal)}
        </span>
        <span className={cn(UNIT_SUFFIX_CLASS, positive ? "text-emerald-700" : "text-red-700")} aria-hidden>
          €
        </span>
      </span>
    </div>
  );
}

type PersistableFieldKey =
  | "budget"
  | "prevPct"
  | "prevEuro"
  | "actPct"
  | "actEuro"
  | "acompteSt";

const inlineNumInputClass =
  "w-full min-w-0 rounded border border-transparent bg-transparent py-0.5 text-right outline-none transition-colors focus:border-blue-400 focus:bg-white focus:ring-1 focus:ring-blue-300 disabled:opacity-60 tabular-nums text-[0.8125rem] sm:text-[0.9375rem]";

function InlinePersistCell(props: {
  auditKey: string;
  rowBg?: string;
  className?: string;
  style?: CSSProperties;
  readOnly: boolean;
  persistEnabled: boolean;
  field: PersistableFieldKey;
  value: number;
  format: "euro" | "percent";
  workItemId: string;
  monthIndex?: number;
  persistProjectId: string | null | undefined;
  onPersistSuccess: () => void | Promise<void>;
}) {
  const {
    auditKey,
    rowBg,
    className,
    style,
    readOnly,
    persistEnabled,
    field,
    value,
    format,
    workItemId,
    monthIndex,
    persistProjectId,
    onPersistSuccess,
  } = props;
  const editable = Boolean(persistProjectId && persistEnabled && !readOnly);
  const cellAudit = useCellAudit();
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const safeValue = typeof value === "number" && Number.isFinite(value) ? value : 0;

  const defaultInput =
    format === "percent"
      ? safeValue.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 4 })
      : new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(safeValue);

  const commit = async (raw: string) => {
    if (!persistProjectId) return;
    const n = parseFrenchNumber(raw);
    if (n === null) {
      setLocalError("Nombre invalide");
      return;
    }
    const eps = format === "percent" ? 1e-6 : 0.005;
    if (Math.abs(n - safeValue) < eps) {
      setLocalError(null);
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      const body =
        field === "budget"
          ? { workItemId, field, value: n }
          : { workItemId, monthIndex, field, value: n };
      const res = await fetch(`/api/projects/${persistProjectId}/dashboard/cell`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string; detail?: string; hint?: string };
      if (!res.ok) {
        const parts = [data.error, data.detail, data.hint].filter(
          (x): x is string => typeof x === "string" && x.length > 0,
        );
        throw new Error(parts.length > 0 ? parts.join(" — ") : "Enregistrement impossible");
      }
      if (cellAudit) {
        await cellAudit.recordCellEdit({
          auditKey,
          fieldLabel: CELL_AUDIT_FIELD_LABELS[field] ?? field,
          previousLabel: format === "percent" ? formatHundredthAsPercent(safeValue) : formatEuroReadable(safeValue),
          newLabel: format === "percent" ? formatHundredthAsPercent(n) : formatEuroReadable(n),
        });
      }
      await onPersistSuccess();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuditedTableCell
      auditKey={auditKey}
      rowBg={rowBg}
      readOnly={readOnly}
      className={cn(className, saving && "opacity-70")}
      style={style}
    >
      <div className="relative min-h-[1.25rem]">
        {editable ? (
          <div className="flex w-full min-w-0 items-baseline justify-end gap-0.5">
            <input
              key={`${auditKey}-${safeValue}`}
              type="text"
              inputMode="decimal"
              defaultValue={defaultInput}
              disabled={saving}
              aria-label={field}
              className={cn(inlineNumInputClass, "min-w-0 flex-1")}
              onBlur={(e) => void commit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            <span className={UNIT_SUFFIX_CLASS} aria-hidden>
              {format === "euro" ? "€" : "%"}
            </span>
          </div>
        ) : format === "percent" ? (
          <AmountPercentHundred value={safeValue} />
        ) : (
          <AmountEuro value={safeValue} />
        )}
        {localError ? <span className="mt-0.5 block text-[10px] leading-tight text-red-600">{localError}</span> : null}
      </div>
    </AuditedTableCell>
  );
}

export function ProjectDashboard(props: {
  frame: ProjectFinancialFrame;
  workItems: WorkItemDashboardNode[];
  /** Si défini : liste des chantiers en base + bouton « Nouveau chantier ». Sinon liste démo. */
  projectsNav?: ProjectsNavProps;
  /** Bandeau optionnel (ex. mode démo sans base). */
  demoBanner?: string | null;
  /** Clé stable pour l’historique d’audit des cellules (localStorage). */
  auditProjectKey?: string;
  /** Entrées d’audit initiales (ex. démo). Fusionnées avec le stockage local. */
  auditSeed?: CellAuditMap;
  /** Mode base : id projet pour PATCH des cellules ; absent en démo. */
  persistProjectId?: string | null;
  /** Après sauvegarde réussie (rechargement dashboard). */
  onPersistSuccess?: () => void | Promise<void>;
  /** Après mise à jour du cadrage chantier (nom, client, mois, montants). */
  onProjectSettingsSaved?: () => void | Promise<void>;
  /** Après suppression définitive du chantier (ex. recharger la liste). */
  onProjectDeleted?: () => void | Promise<void>;
}) {
  const {
    frame,
    workItems: initialWorkItems,
    projectsNav,
    demoBanner,
    auditProjectKey = "demo-residence-chevin",
    auditSeed = demoCellAuditSeed,
    persistProjectId,
    onPersistSuccess = async () => {},
    onProjectSettingsSaved,
    onProjectDeleted,
  } = props;
  const { canCreateProjects, canEditForecast, canEditActual, isFieldEditable, ready: roleReady } = useAppRole();
  const forecastLocked = !canEditForecast;
  const actualLocked = !canEditActual;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [billingLineParentId, setBillingLineParentId] = useState<string | null>(null);
  const [billingDeleteWorkItemId, setBillingDeleteWorkItemId] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && localStorage.getItem(SIDEBAR_COLLAPSED_LS) === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(SIDEBAR_COLLAPSED_LS, sidebarCollapsed ? "1" : "0");
      }
    } catch {
      /* ignore */
    }
  }, [sidebarCollapsed]);

  const months: ProjectMonthDefinition[] = useMemo(
    () => buildProjectMonthDefinitions(frame.startDateIso, frame.forecastMonthCount, "fr"),
    [frame.startDateIso, frame.forecastMonthCount],
  );
  const monthIndices = useMemo(() => months.map((m) => m.monthIndex), [months]);
  const firstMonthIndex = monthIndices[0] ?? 1;

  const visibleRows = useMemo(
    () => flattenWorkItemsRespectingCollapse(initialWorkItems, collapsed),
    [initialWorkItems, collapsed],
  );

  /** Zone scroll du tableau : si le contenu rétrécit (repli), on borne scrollTop pour ne pas « perdre » le bas (tfoot). */
  const dashboardTableScrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = dashboardTableScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (el.scrollTop > maxScroll) {
      el.scrollTop = maxScroll;
    }
  }, [collapsed, visibleRows.length]);

  const rollup = useMemo(
    () => buildRollupByNodeAndMonth(initialWorkItems, monthIndices),
    [initialWorkItems, monthIndices],
  );

  const remainingMap = useMemo(
    () => buildRemainingByNodeAndMonth(initialWorkItems, monthIndices),
    [initialWorkItems, monthIndices],
  );

  /** Total Acompte ST sur l’horizon (somme des mois) — colonne unique à côté du budget. */
  const sumAcompteStEuroByRowId = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of visibleRows) {
      let s = 0;
      for (const m of monthIndices) {
        s += rollup.get(row.id)?.get(m)?.acompteStEuro ?? 0;
      }
      map.set(row.id, s);
    }
    return map;
  }, [visibleRows, rollup, monthIndices]);

  /** Total Acompte ST chantier (somme des totaux mensuels feuilles + ligne avance). */
  const footerTotalAcompteStEuro = useMemo(() => {
    let t = 0;
    for (const m of months) {
      let ast = 0;
      for (const row of visibleRows) {
        const cell = rollup.get(row.id)?.get(m.monthIndex);
        if (!cell) continue;
        const hasCh = nodeHasChildren(row.id, initialWorkItems);
        if (row.id === "wi-advance") {
          ast += cell.acompteStEuro;
          continue;
        }
        if (hasCh) continue;
        ast += cell.acompteStEuro;
      }
      t += ast;
    }
    return t;
  }, [months, visibleRows, rollup, initialWorkItems]);

  const throughMonth = monthIndices[monthIndices.length - 1] ?? 1;
  const kpis = useMemo(
    () =>
      computeDashboardKpis({
        frame,
        workItems: initialWorkItems,
        monthIndices,
        throughMonthIndex: throughMonth,
      }),
    [frame, initialWorkItems, monthIndices, throughMonth],
  );

  /**
   * Avancement prévisionnel cumulé fin de mois (chantier) : somme des Prév. € feuilles
   * (hors lignes parentes et hors ligne avance) depuis le mois 1, et % du budget travaux.
   */
  const cumForecastProgressByMonth = useMemo(() => {
    const totalBudget = kpis.totalConstructionBudgetEuro;
    const map = new Map<number, { cumEuro: number; cumRatio: number | null }>();
    let runningEuro = 0;
    for (const m of monthIndices) {
      let monthPlanned = 0;
      for (const row of visibleRows) {
        if (row.id === "wi-advance") continue;
        if (row.rowKind === "BILLING_INFO") continue;
        if (nodeHasChildren(row.id, initialWorkItems)) continue;
        const cell = rollup.get(row.id)?.get(m);
        if (cell) monthPlanned += cell.plannedBudgetEuro;
      }
      runningEuro += monthPlanned;
      map.set(m, {
        cumEuro: runningEuro,
        cumRatio: totalBudget > 0 ? Math.min(1, runningEuro / totalBudget) : null,
      });
    }
    return map;
  }, [visibleRows, rollup, initialWorkItems, monthIndices, kpis.totalConstructionBudgetEuro]);

  /**
   * Mois dont le prévisionnel est figé : le cumul des Prév. € (feuilles) des mois **précédents**
   * atteint déjà 100 % du budget travaux — on ne peut plus « compléter » les mois suivants.
   */
  const forecastLockedByPriorCumulative = useMemo(() => {
    const total = kpis.totalConstructionBudgetEuro;
    const map = new Map<number, boolean>();
    if (total <= 0) {
      for (const m of monthIndices) map.set(m, false);
      return map;
    }
    let prevCumEuro = 0;
    for (const m of monthIndices) {
      map.set(m, roundEuro2(prevCumEuro) >= roundEuro2(total));
      const step = cumForecastProgressByMonth.get(m);
      prevCumEuro = step?.cumEuro ?? prevCumEuro;
    }
    return map;
  }, [monthIndices, cumForecastProgressByMonth, kpis.totalConstructionBudgetEuro]);

  /**
   * Ligne « Totaux € » et ratios fournisseurs du mois : sommes sur les feuilles (hors parents, hors avance),
   * sous-traitance = sous-ouvrages avec parent (parentId défini).
   */
  /** Pied de tableau : prévisionnel mois — avant / après prise en compte des acomptes ST sur les lignes. */
  const footerAmortissementByMonth = useMemo(() => {
    const avant = new Map<number, number>();
    const apres = new Map<number, number>();
    for (const m of monthIndices) {
      avant.set(
        m,
        sumAvantAmortissementPlannedEuro(initialWorkItems, rollup, m),
      );
      apres.set(
        m,
        sumApresAmortissementEuro(initialWorkItems, rollup, m),
      );
    }
    return { avant, apres };
  }, [monthIndices, visibleRows, rollup, initialWorkItems]);

  const footerMonthTotalsByMonth = useMemo(() => {
    const map = new Map<
      number,
      {
        totalPlannedEuro: number;
        totalActualEuro: number;
        totalVarianceEuro: number;
        totalRafEuro: number;
        supplierProgressBudgetRatio: number | null;
        supplierProgressActualRatio: number | null;
      }
    >();
    for (const m of monthIndices) {
      let totalPlannedEuro = 0;
      let totalActualEuro = 0;
      let totalVarianceEuro = 0;
      let totalRafEuro = 0;
      let subcontractPlannedEuro = 0;
      let subcontractActualEuro = 0;
      for (const row of visibleRows) {
        const cell = rollup.get(row.id)?.get(m);
        if (!cell) continue;
        const hasCh = nodeHasChildren(row.id, initialWorkItems);
        if (row.id === "wi-advance" || hasCh || row.rowKind === "BILLING_INFO") continue;
        totalPlannedEuro += cell.plannedBudgetEuro;
        totalActualEuro += cell.actualSupplierCostEuro;
        totalVarianceEuro += computeCostVarianceEuro(cell.plannedBudgetEuro, cell.actualSupplierCostEuro);
        totalRafEuro += remainingMap.get(row.id)?.get(m) ?? 0;
        if (row.parentId != null) {
          subcontractPlannedEuro += cell.plannedBudgetEuro;
          subcontractActualEuro += cell.actualSupplierCostEuro;
        }
      }
      const { supplierProgressBudgetRatio, supplierProgressActualRatio } = computeMonthlySupplierShareRatios({
        subcontractPlannedEuro,
        totalPlannedEuro,
        subcontractActualEuro,
        totalActualEuro,
      });
      map.set(m, {
        totalPlannedEuro,
        totalActualEuro,
        totalVarianceEuro,
        totalRafEuro,
        supplierProgressBudgetRatio,
        supplierProgressActualRatio,
      });
    }
    return map;
  }, [monthIndices, visibleRows, rollup, initialWorkItems, remainingMap]);

  const toggleCollapse = useCallback((id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const parentIdsWithChildren = useMemo(
    () => getWorkItemIdsWithChildren(initialWorkItems),
    [initialWorkItems],
  );

  const toggleExpandCollapseAll = useCallback(() => {
    setCollapsed((prev) => {
      if (parentIdsWithChildren.length === 0) return prev;
      const allExpanded = parentIdsWithChildren.every((id) => !prev.has(id));
      if (allExpanded) return new Set(parentIdsWithChildren);
      return new Set();
    });
  }, [parentIdsWithChildren]);

  const allWorkExpanded = useMemo(
    () =>
      parentIdsWithChildren.length === 0 ||
      parentIdsWithChildren.every((id) => !collapsed.has(id)),
    [parentIdsWithChildren, collapsed],
  );

  const clientAggByMonth = useMemo(() => {
    const leaves = getConstructionLeaves(initialWorkItems);
    return aggregateLeafMonths(leaves, monthIndices);
  }, [initialWorkItems, monthIndices]);

  const theadRef = useRef<HTMLTableSectionElement>(null);
  /** Hauteur totale du `<thead>` — base du `top` des lignes cadrage marché figées. */
  const [theadHeightPx, setTheadHeightPx] = useState(0);
  /** Hauteur de la 1re ligne d’en-tête (mois) — pour le `sticky` des sous-colonnes du thead uniquement. */
  const [theadRow1HeightPx, setTheadRow1HeightPx] = useState(48);

  useLayoutEffect(() => {
    const thead = theadRef.current;
    if (!thead) return;
    const update = () => {
      const full = thead.getBoundingClientRect().height;
      if (full > 0) setTheadHeightPx(Math.round(full * 100) / 100);
      const firstRow = thead.rows[0];
      if (firstRow) {
        const r1 = firstRow.getBoundingClientRect().height;
        if (r1 > 0) setTheadRow1HeightPx(Math.round(r1 * 100) / 100);
      }
    };
    update();
    const ro = new ResizeObserver(() => {
      requestAnimationFrame(update);
    });
    ro.observe(thead);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [months, forecastLocked, actualLocked, collapsed, parentIdsWithChildren.length, initialWorkItems.length]);

  return (
    <CellAuditProvider key={auditProjectKey} projectKey={auditProjectKey} seed={auditSeed}>
    <div className="flex min-h-0 w-full max-w-[100vw] flex-1 flex-col overflow-hidden bg-[#f7f7f8] md:flex-row">
      {/* Sidebar : reste visible ; le défilement est uniquement dans la zone principale */}
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col overflow-hidden border-b border-zinc-200/90 bg-white transition-[width] duration-200 ease-out",
          "md:h-full md:min-h-0 md:border-b-0 md:border-r",
          sidebarCollapsed ? "md:w-[4.5rem]" : "md:w-60 xl:w-64 2xl:w-72",
        )}
      >
        <div className="relative flex min-h-[3.25rem] items-center justify-center border-b border-zinc-100 py-2.5 pl-2 pr-10 md:min-h-[3.5rem] md:pl-2 md:pr-11">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="absolute right-1.5 top-1/2 z-10 hidden -translate-y-1/2 shrink-0 rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 shadow-sm transition-colors hover:bg-zinc-50 md:inline-flex"
            title={sidebarCollapsed ? "Agrandir le menu" : "Réduire le menu"}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Agrandir le menu" : "Réduire le menu"}
          >
            {sidebarCollapsed ? <ChevronRight className="size-4" aria-hidden /> : <ChevronLeft className="size-4" aria-hidden />}
          </button>
          {!sidebarCollapsed ? (
            <div className="flex min-w-0 w-full max-w-full justify-center px-1 sm:px-2">
              <AlteaConstructionLogo compact />
            </div>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className={cn("min-h-0 flex-1 overflow-y-auto px-3 py-3", sidebarCollapsed && "md:px-1.5 md:py-2")}>
            {canCreateProjects ? (
              <Link
                href="/admin/users"
                title="Utilisateurs"
                className={cn(
                  "mb-1 flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900",
                  sidebarCollapsed && "md:justify-center md:px-1.5",
                )}
              >
                <Users className="size-4 shrink-0 text-zinc-500" aria-hidden />
                <span className={cn(sidebarCollapsed && "md:sr-only")}>Utilisateurs</span>
              </Link>
            ) : null}

            <div
              className={cn(
                "mb-1 flex items-center justify-between gap-2 px-2",
                sidebarCollapsed && "md:justify-center",
              )}
            >
              <p
                className={cn(
                  "text-[11px] font-semibold uppercase tracking-wider text-zinc-400",
                  sidebarCollapsed && "md:sr-only",
                )}
              >
                Chantiers
              </p>
              {projectsNav && canCreateProjects ? (
                <button
                  type="button"
                  onClick={projectsNav.onNewProject}
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 shadow-sm transition-colors hover:bg-violet-50 hover:text-violet-700",
                    sidebarCollapsed && "md:mx-auto",
                  )}
                  title="Nouveau chantier"
                >
                  <Plus className="size-4" />
                </button>
              ) : null}
            </div>
            <nav className="mt-2 flex flex-col gap-0.5">
              {projectsNav
                ? projectsNav.projects.map((p) => {
                    const active = p.id === projectsNav.selectedId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => projectsNav.onSelect(p.id)}
                        title={p.name}
                        className={cn(
                          "flex items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium transition-colors",
                          sidebarCollapsed && "md:justify-center md:px-1.5",
                          active ? "bg-violet-50 text-violet-900" : "text-zinc-600 hover:bg-zinc-50",
                        )}
                      >
                        <Folder className={cn("size-4 shrink-0", active ? "text-violet-600" : "text-zinc-400")} />
                        <span className={cn("truncate", sidebarCollapsed && "md:sr-only")}>{p.name}</span>
                      </button>
                    );
                  })
                : DEMO_PROJECT_NAV.map((name) => {
                    const active = name === "Chantier Alpha";
                    return (
                      <button
                        key={name}
                        type="button"
                        title={name}
                        className={cn(
                          "flex items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium transition-colors",
                          sidebarCollapsed && "md:justify-center md:px-1.5",
                          active ? "bg-violet-50 text-violet-900" : "text-zinc-600 hover:bg-zinc-50",
                        )}
                      >
                        <Folder className={cn("size-4 shrink-0", active ? "text-violet-600" : "text-zinc-400")} />
                        <span className={cn("truncate", sidebarCollapsed && "md:sr-only")}>{name}</span>
                      </button>
                    );
                  })}
            </nav>
          </div>

          <SidebarUserFooter collapsed={sidebarCollapsed} />
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {demoBanner ? (
          <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
            {demoBanner}
          </div>
        ) : null}
        <header className="shrink-0 border-b border-zinc-200/90 bg-white px-4 py-3.5 sm:px-6 sm:py-4 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold leading-tight tracking-tight text-zinc-900 sm:text-xl">
                Tableau de suivi des coûts
              </h1>
              <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
                {frame.name}
                <span className="text-zinc-300"> • </span>
                Phase travaux principaux
              </p>
            </div>
            {persistProjectId && canCreateProjects ? (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 rounded-lg border-zinc-200 bg-white shadow-sm hover:bg-zinc-50"
                  onClick={() => setEditProjectOpen(true)}
                >
                  <Pencil className="size-3.5" aria-hidden />
                  Modifier le chantier
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 rounded-lg border-red-200/90 text-red-700 shadow-sm hover:bg-red-50"
                  onClick={() => setDeleteProjectOpen(true)}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Supprimer le chantier
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            ref={dashboardTableScrollRef}
            className="min-h-0 min-w-0 flex-1 overflow-auto rounded-xl bg-zinc-100/80 p-2 sm:p-3"
          >
            <div className="rounded-lg border border-zinc-200/90 bg-white shadow-[0_1px_3px_0_rgb(0_0_0/0.06),0_1px_2px_-1px_rgb(0_0_0/0.06)] ring-1 ring-zinc-950/[0.04]">
            <table className="w-max min-w-full border-separate border-spacing-0 bg-white text-sm xl:text-[0.9375rem]">
              <colgroup>
                <col style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }} />
                <col style={{ width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }} />
                <col style={{ width: STICKY_ACOMPTE_ST_W, minWidth: STICKY_ACOMPTE_ST_W }} />
                {months.flatMap((m) =>
                  Array.from({ length: MONTH_GROUP_COLS }, (_, i) => (
                    <col key={`${m.monthIndex}-${i}`} style={{ minWidth: COL_MIN_PX, width: COL_MIN_PX }} />
                  )),
                )}
              </colgroup>
              <thead ref={theadRef}>
                <tr className="bg-zinc-50 text-left text-[11px] font-semibold tracking-wide text-zinc-800">
                  <th
                    rowSpan={2}
                    className="border-t border-b border-r border-zinc-200 bg-zinc-50 px-2 py-1.5 align-top sm:px-3 sm:py-2.5"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <span className="leading-tight">Ouvrage / lot</span>
                      {parentIdsWithChildren.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={!allWorkExpanded}
                            title={allWorkExpanded ? "Tout replier" : "Tout déplier"}
                            aria-label={allWorkExpanded ? "Tout replier les ouvrages" : "Tout déplier les ouvrages"}
                            onClick={toggleExpandCollapseAll}
                            className={cn(
                              "relative inline-flex h-6 w-11 shrink-0 cursor-pointer overflow-hidden rounded-full border transition-colors",
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2",
                              !allWorkExpanded
                                ? "border-violet-500 bg-violet-600"
                                : "border-zinc-200 bg-zinc-200 hover:bg-zinc-300/80",
                            )}
                          >
                            <span
                              aria-hidden
                              className={cn(
                                "pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-[left,right] duration-200 ease-out",
                                !allWorkExpanded ? "right-0.5 left-auto" : "left-0.5 right-auto",
                              )}
                            />
                          </button>
                          <span className="text-[10px] font-normal leading-tight text-zinc-500">
                            {allWorkExpanded ? "Tout déplié" : "Tout replié"}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </th>
                  <th
                    rowSpan={2}
                    className={cn(
                      "border-t border-b border-r border-zinc-200 bg-zinc-50 px-2 py-1.5 text-right align-middle text-zinc-800 sm:px-3 sm:py-3",
                      HEADER_ROW1_H,
                      forecastLocked && "bg-zinc-100 text-zinc-500",
                    )}
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    Budget total €
                  </th>
                  <th
                    rowSpan={2}
                    className={cn(
                      "border-t border-b border-r border-zinc-200 bg-zinc-50 px-1.5 py-1.5 text-right align-middle text-zinc-800 sm:px-2 sm:py-3",
                      HEADER_ROW1_H,
                      actualLocked && "bg-zinc-100 text-zinc-500",
                    )}
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    <span className="block leading-tight text-[10px] font-semibold sm:text-[11px]">Acompte ST</span>
                  </th>
                  {months.map((m) => (
                    <th
                      key={m.monthIndex}
                      colSpan={MONTH_GROUP_COLS}
                      className={cn(
                        "border-t border-b border-l-2 border-l-violet-300/60 border-r border-r-zinc-200 bg-zinc-100 px-2 text-center text-xs font-semibold text-zinc-800",
                        HEADER_ROW1_H,
                      )}
                    >
                      <span className="line-clamp-2 leading-tight">{m.label}</span>
                    </th>
                  ))}
                </tr>
                <tr className="bg-white text-[10px] font-semibold tracking-wide text-zinc-700">
                  {months.flatMap((m) => (
                    <MonthSubHeaders
                      key={m.monthIndex}
                      monthKey={m.monthIndex}
                      forecastLocked={forecastLocked}
                      forecastLockedByCumulative={forecastLockedByPriorCumulative.get(m.monthIndex) ?? false}
                      actualLocked={actualLocked}
                    />
                  ))}
                </tr>
              </thead>
              <tbody className="text-zinc-800 [&>tr>td]:border-b [&>tr>td]:border-r [&>tr>td]:border-zinc-200">
                <FrameMarketSummaryRows
                  months={months}
                  frame={frame}
                  clientAggByMonth={clientAggByMonth}
                  theadHeightPx={theadHeightPx}
                />
                <ClientCashflowHeaderRows months={months} frame={frame} clientAggByMonth={clientAggByMonth} />
                {visibleRows.map((row, rowIndex) => {
                  const depth = depthOfNode(row.id, initialWorkItems);
                  const hasCh = nodeHasChildren(row.id, initialWorkItems);
                  const onlyBillingUnder = hasOnlyBillingChildren(row.id, initialWorkItems);
                  const hasConstructionChildren = hasCh && !onlyBillingUnder;
                  const isCollapsed = collapsed.has(row.id);
                  const isBillingInfo = row.rowKind === "BILLING_INFO";
                  const isBillingApresLine = row.code === BILLING_INFO_APRES_ACOMPTE_CODE;
                  const isBillingAcomptePctLine = row.code === BILLING_INFO_ACOMPTE_PCT_CODE;
                  const parentWorkItem = row.parentId
                    ? initialWorkItems.find((n) => n.id === row.parentId)
                    : undefined;
                  const displayBudget =
                    hasConstructionChildren || row.rowKind === "PARENT"
                      ? subtreeTotalBudgetEuro(row.id, initialWorkItems)
                      : row.totalBudgetEuro;
                  const canPersistLeaf =
                    (!hasCh || onlyBillingUnder) && row.rowKind !== "PLACEHOLDER";
                  const canPersistForecastActual = canPersistLeaf && !isBillingInfo;
                  const canPersistAcompteStSticky = canPersistLeaf && isBillingInfo && !isBillingApresLine;
                  const rowBg = rowIndex % 2 === 1 ? "bg-zinc-50/80" : "bg-white";
                  return (
                    <tr key={row.id} className={cn("group transition-colors", rowBg)}>
                      <td
                        className={cn(
                          "sticky left-0 z-30 border-r border-zinc-200 px-1.5 py-1.5 align-middle shadow-[4px_0_12px_-4px_rgba(0,0,0,0.08)] sm:px-2 sm:py-2.5",
                          rowBg,
                          "group-hover:bg-violet-50/60",
                        )}
                        style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                      >
                        <div
                          className="flex w-full min-w-0 items-center gap-2"
                          style={{ paddingLeft: 8 + depth * 14 }}
                        >
                          {hasCh ? (
                            <button
                              type="button"
                              onClick={() => toggleCollapse(row.id)}
                              className="rounded p-0.5 text-zinc-500 hover:bg-zinc-100/95"
                              aria-expanded={!isCollapsed}
                            >
                              {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
                            </button>
                          ) : (
                            <span className="inline-block w-5 shrink-0" />
                          )}
                          <WorkPackageIcon rowId={row.id} title={row.title} rowKind={row.rowKind} />
                          <span
                            className="min-w-0 flex-1 truncate font-medium text-zinc-900"
                            title={row.title}
                          >
                            {row.title}
                          </span>
                          {isBillingInfo && !isBillingApresLine && persistProjectId && canCreateProjects ? (
                            <button
                              type="button"
                              className="ml-auto shrink-0 rounded p-1 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                              title="Supprimer l’information de facturation"
                              aria-label="Supprimer l’information de facturation"
                              onClick={() => setBillingDeleteWorkItemId(row.id)}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          ) : null}
                          {persistProjectId && canCreateProjects && !isBillingInfo && isBillingInfoAddTargetRow(row, initialWorkItems) ? (
                            <button
                              type="button"
                              className="ml-auto shrink-0 rounded p-1 text-violet-600 hover:bg-violet-50"
                              title="Ajouter une information de facturation sur ce sous-ouvrage (Acompte ST)"
                              aria-label="Ajouter une information de facturation sur ce sous-ouvrage"
                              onClick={() => setBillingLineParentId(row.id)}
                            >
                              <Plus className="size-4" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                      {isBillingInfo ? (
                        <AuditedTableCell
                          auditKey={makeAuditKey(row.id, "budget", "budget")}
                          rowBg={rowBg}
                          readOnly
                          className={cn(
                            "sticky z-30 border-r border-zinc-200 font-medium text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                            cellNum,
                          )}
                          style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                        >
                          {"\u00a0"}
                        </AuditedTableCell>
                      ) : hasConstructionChildren || row.rowKind === "PARENT" ? (
                        <AuditedTableCell
                          auditKey={makeAuditKey(row.id, "budget", "budget")}
                          rowBg={rowBg}
                          readOnly
                          className={cn(
                            "sticky z-30 border-r border-zinc-200 font-medium shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                            cellNum,
                          )}
                          style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                        >
                          <AmountEuro value={displayBudget} />
                        </AuditedTableCell>
                      ) : (
                        <InlinePersistCell
                          auditKey={makeAuditKey(row.id, "budget", "budget")}
                          rowBg={rowBg}
                          readOnly={!roleReady || !isFieldEditable("budget") || forecastLocked}
                          persistEnabled={canPersistForecastActual}
                          field="budget"
                          value={row.totalBudgetEuro}
                          format="euro"
                          workItemId={row.id}
                          persistProjectId={persistProjectId}
                          onPersistSuccess={onPersistSuccess}
                          className={cn(
                            "sticky z-30 border-r border-zinc-200 font-medium shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                            cellNum,
                          )}
                          style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                        />
                      )}
                      {isBillingInfo && !isBillingApresLine ? (
                        <InlinePersistCell
                          auditKey={makeAuditKey(row.id, "budget", "acompteStSum")}
                          rowBg={rowBg}
                          readOnly={!roleReady || !isFieldEditable("acompteSt") || actualLocked}
                          persistEnabled={canPersistAcompteStSticky}
                          field="acompteSt"
                          value={row.months[firstMonthIndex]?.acompteStEuro ?? 0}
                          format="euro"
                          workItemId={row.id}
                          monthIndex={firstMonthIndex}
                          persistProjectId={persistProjectId}
                          onPersistSuccess={onPersistSuccess}
                          className={cn(
                            "sticky z-30 border-r border-zinc-200 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                            cellNum,
                          )}
                          style={{
                            left: STICKY_LEFT_ACOMPTE_ST,
                            width: STICKY_ACOMPTE_ST_W,
                            minWidth: STICKY_ACOMPTE_ST_W,
                          }}
                        />
                      ) : isBillingApresLine ? (
                        <AuditedTableCell
                          auditKey={makeAuditKey(row.id, "budget", "acompteStSum")}
                          rowBg={rowBg}
                          readOnly
                          className={cn(
                            "sticky z-30 border-r border-zinc-200 text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                            cellNum,
                          )}
                          style={{
                            left: STICKY_LEFT_ACOMPTE_ST,
                            width: STICKY_ACOMPTE_ST_W,
                            minWidth: STICKY_ACOMPTE_ST_W,
                          }}
                        >
                          {"\u00a0"}
                        </AuditedTableCell>
                      ) : (
                        <AuditedTableCell
                          auditKey={makeAuditKey(row.id, "budget", "acompteStSum")}
                          rowBg={rowBg}
                          readOnly
                          className={cn(
                            "sticky z-30 border-r border-zinc-200 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                            cellNum,
                          )}
                          style={{
                            left: STICKY_LEFT_ACOMPTE_ST,
                            width: STICKY_ACOMPTE_ST_W,
                            minWidth: STICKY_ACOMPTE_ST_W,
                          }}
                        >
                          <AmountEuro value={sumAcompteStEuroByRowId.get(row.id) ?? 0} />
                        </AuditedTableCell>
                      )}
                      {months.flatMap((m) => {
                        const prevLockedByCumulative = forecastLockedByPriorCumulative.get(m.monthIndex) ?? false;
                        const cell = rollup.get(row.id)?.get(m.monthIndex);
                        const rem = remainingMap.get(row.id)?.get(m.monthIndex) ?? 0;
                        const raw = row.months[m.monthIndex] ?? emptyMonthInput();
                        if (!cell) {
                          return (
                            <InactiveMonthCells
                              key={`${row.id}-${m.monthIndex}`}
                              colSpan={MONTH_GROUP_COLS}
                              rowBg={rowBg}
                              message="—"
                            />
                          );
                        }
                        const variance = computeCostVarianceEuro(cell.plannedBudgetEuro, cell.actualSupplierCostEuro);
                        const actCostPct =
                          row.totalBudgetEuro > 0 && !isBillingInfo
                            ? roundPercentHundred((cell.actualSupplierCostEuro / row.totalBudgetEuro) * 100)
                            : 0;
                        const prevForecastLocked =
                          !roleReady ||
                          !isFieldEditable("prevPct") ||
                          forecastLocked ||
                          prevLockedByCumulative;

                        const parentPrevPctThisMonth =
                          parentWorkItem?.months[m.monthIndex]?.forecastCompletionPercent ?? 0;
                        const acompteIdsForSolde = isBillingAcomptePctLine
                          ? [row.id]
                          : descendantAcompteBillingLineIds(row.id, initialWorkItems);
                        let soldeAcompteEuro: number | null = null;
                        if (acompteIdsForSolde.length > 0) {
                          let raw = 0;
                          let any = false;
                          for (const aid of acompteIdsForSolde) {
                            const sc = rollup.get(aid)?.get(m.monthIndex);
                            if (sc) {
                              any = true;
                              raw += (sc.acompteStEuro ?? 0) - (sc.plannedBudgetEuro ?? 0);
                            }
                          }
                          if (any) soldeAcompteEuro = roundEuro2(raw);
                        }
                        return [
                          hasConstructionChildren ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevPct")}
                              rowBg={rowBg}
                              readOnly
                              className={cellNumForecastMonthStart}
                            >
                              —
                            </AuditedTableCell>
                          ) : isBillingInfo && isBillingAcomptePctLine ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevPct")}
                              rowBg={rowBg}
                              readOnly
                              className={cn(cellNumForecastMonthStart, "text-zinc-800")}
                            >
                              <span title="Prév. % du sous-ouvrage (référence)">
                                <AmountPercentHundred value={parentPrevPctThisMonth} />
                              </span>
                            </AuditedTableCell>
                          ) : isBillingInfo && isBillingApresLine ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevPct")}
                              rowBg={rowBg}
                              readOnly
                              className={cn(cellNumForecastMonthStart, "text-zinc-400")}
                            >
                              {"\u00a0"}
                            </AuditedTableCell>
                          ) : isBillingInfo ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevPct")}
                              rowBg={rowBg}
                              readOnly
                              className={cellNumForecastMonthStart}
                            >
                              —
                            </AuditedTableCell>
                          ) : row.rowKind === "PLACEHOLDER" ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevPct")}
                              rowBg={rowBg}
                              readOnly
                              className={cn(cellNumForecastMonthStart, "text-zinc-600")}
                            >
                              <AmountPercentHundred value={raw.forecastCompletionPercent} />
                            </AuditedTableCell>
                          ) : (
                            <InlinePersistCell
                              key={`${row.id}-${m.monthIndex}-p1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevPct")}
                              rowBg={rowBg}
                              readOnly={prevForecastLocked}
                              persistEnabled={canPersistForecastActual}
                              field="prevPct"
                              format="percent"
                              value={raw.forecastCompletionPercent}
                              workItemId={row.id}
                              monthIndex={m.monthIndex}
                              persistProjectId={persistProjectId}
                              onPersistSuccess={onPersistSuccess}
                              className={cellNumForecastMonthStart}
                            />
                          ),
                          hasConstructionChildren || isBillingInfo ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p2`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevEuro")}
                              rowBg={rowBg}
                              readOnly={
                                !roleReady ||
                                !isFieldEditable("prevEuro") ||
                                forecastLocked ||
                                prevLockedByCumulative
                              }
                              className={cellNumForecastBorderL}
                            >
                              <AmountEuro value={cell.plannedBudgetEuro} />
                            </AuditedTableCell>
                          ) : (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-p2`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "prevEuro")}
                              rowBg={rowBg}
                              readOnly
                              className={cn(cellNumForecastBorderL, "text-zinc-600")}
                            >
                              <span
                                className="inline-flex w-full min-w-0 justify-end"
                                title="Montant dérivé : Prév. % × budget ligne"
                              >
                                <AmountEuro value={cell.plannedBudgetEuro} />
                              </span>
                            </AuditedTableCell>
                          ),
                          <AuditedTableCell
                            key={`${row.id}-${m.monthIndex}-solde`}
                            auditKey={makeAuditKey(row.id, m.monthIndex, "soldeAcompteAmortir")}
                            rowBg={rowBg}
                            readOnly
                            className={cellNumSolde}
                          >
                            {soldeAcompteEuro != null ? (
                              <AmountEuro value={soldeAcompteEuro} />
                            ) : (
                              "\u00a0"
                            )}
                          </AuditedTableCell>,
                          hasConstructionChildren || isBillingInfo ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-a1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "actPct")}
                              rowBg={rowBg}
                              readOnly={!roleReady || !isFieldEditable("actPct") || actualLocked}
                              className={cellNumActual}
                            >
                              —
                            </AuditedTableCell>
                          ) : (
                            <InlinePersistCell
                              key={`${row.id}-${m.monthIndex}-a1`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "actPct")}
                              rowBg={rowBg}
                              readOnly={!roleReady || !isFieldEditable("actPct") || actualLocked}
                              persistEnabled={canPersistForecastActual}
                              field="actPct"
                              value={actCostPct}
                              format="percent"
                              workItemId={row.id}
                              monthIndex={m.monthIndex}
                              persistProjectId={persistProjectId}
                              onPersistSuccess={onPersistSuccess}
                              className={cellNumActual}
                            />
                          ),
                          hasConstructionChildren || isBillingInfo ? (
                            <AuditedTableCell
                              key={`${row.id}-${m.monthIndex}-a2`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "actEuro")}
                              rowBg={rowBg}
                              readOnly={!roleReady || !isFieldEditable("actEuro") || actualLocked}
                              className={cellNumActual}
                            >
                              <AmountEuro value={cell.actualSupplierCostEuro} />
                            </AuditedTableCell>
                          ) : (
                            <InlinePersistCell
                              key={`${row.id}-${m.monthIndex}-a2`}
                              auditKey={makeAuditKey(row.id, m.monthIndex, "actEuro")}
                              rowBg={rowBg}
                              readOnly={!roleReady || !isFieldEditable("actEuro") || actualLocked}
                              persistEnabled={canPersistForecastActual}
                              field="actEuro"
                              value={cell.actualSupplierCostEuro}
                              format="euro"
                              workItemId={row.id}
                              monthIndex={m.monthIndex}
                              persistProjectId={persistProjectId}
                              onPersistSuccess={onPersistSuccess}
                              className={cellNumActual}
                            />
                          ),
                          <AuditedTableCell
                            key={`${row.id}-${m.monthIndex}-d`}
                            auditKey={makeAuditKey(row.id, m.monthIndex, "diff")}
                            rowBg={rowBg}
                            readOnly={!roleReady || !isFieldEditable("diff")}
                            className={cellNum}
                          >
                            <DiffCell value={variance} />
                          </AuditedTableCell>,
                          <AuditedTableCell
                            key={`${row.id}-${m.monthIndex}-rf`}
                            auditKey={makeAuditKey(row.id, m.monthIndex, "raf")}
                            rowBg={rowBg}
                            readOnly={!roleReady || !isFieldEditable("raf")}
                            className={cellNum}
                          >
                            <AmountEuro value={rem} />
                          </AuditedTableCell>,
                        ];
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="[&>tr>td]:border-b [&>tr>td]:border-r [&>tr>td]:border-zinc-200">
                <tr className="bg-zinc-100/95 text-sm font-semibold text-zinc-900">
                  <td
                    className="sticky left-0 z-30 border-t border-r border-zinc-200 bg-zinc-100/95 px-3 py-2.5 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    Totaux €
                  </td>
                  <td
                    className={cn(
                      "sticky z-30 border-t border-r border-zinc-200 bg-zinc-100/95 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                      cellNum,
                    )}
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    <AmountEuro value={kpis.totalConstructionBudgetEuro} />
                  </td>
                  <td
                    className={cn(
                      "sticky z-30 border-t border-r border-zinc-200 bg-zinc-100/95 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                      cellNum,
                    )}
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    <AmountEuro value={footerTotalAcompteStEuro} />
                  </td>
                  {months.flatMap((m) => [
                    <td
                      key={`ft-${m.monthIndex}-p1`}
                      className={cn(gridMonthStart, "border-t border-zinc-200 bg-zinc-100/95 px-3 py-2.5")}
                    />,
                    <td key={`ft-${m.monthIndex}-p2`} className={cn("border-t border-zinc-200 bg-zinc-100/95", cellNumForecast)}>
                      {"\u00a0"}
                    </td>,
                    <td key={`ft-${m.monthIndex}-solde`} className={cn("border-t border-zinc-200 bg-zinc-100/95", cellNumSolde)}>
                      {"\u00a0"}
                    </td>,
                    <td key={`ft-${m.monthIndex}-a1`} className="border-t border-zinc-200 bg-zinc-100/95 px-3 py-2.5" />,
                    <td key={`ft-${m.monthIndex}-a2`} className={cn("border-t border-zinc-200 bg-zinc-100/95", cellNumActual)}>
                      {"\u00a0"}
                    </td>,
                    <td key={`ft-${m.monthIndex}-d`} className={cn("border-t border-zinc-200 bg-zinc-100/95", cellNum)}>
                      {"\u00a0"}
                    </td>,
                    <td key={`ft-${m.monthIndex}-rf`} className={cn("border-t border-zinc-200 bg-zinc-100/95", cellNum)}>
                      {"\u00a0"}
                    </td>,
                  ])}
                </tr>
                <tr className="border-t border-zinc-200 bg-zinc-50/90 text-xs font-medium text-zinc-800">
                  <td
                    className="sticky left-0 z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    <span className="font-medium">Avant amortissement</span>
                  </td>
                  <td
                    className="sticky z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    —
                  </td>
                  <td
                    className="sticky z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    —
                  </td>
                  {months.flatMap((m) => {
                    const euroAvant = footerAmortissementByMonth.avant.get(m.monthIndex) ?? 0;
                    return [
                      <td
                        key={`ft-amort-av-${m.monthIndex}-p1`}
                        className={cn(gridMonthStart, "border-t border-zinc-200 bg-zinc-50/90 px-3 py-2.5")}
                      />,
                      <td
                        key={`ft-amort-av-${m.monthIndex}-p2`}
                        className={cn("border-t border-zinc-200 bg-zinc-50/90", cellNumForecast)}
                      >
                        <AmountEuro value={euroAvant} />
                      </td>,
                      <td
                        key={`ft-amort-av-${m.monthIndex}-solde`}
                        className="border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-av-${m.monthIndex}-a1`}
                        className="border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-av-${m.monthIndex}-a2`}
                        className="border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-av-${m.monthIndex}-d`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-av-${m.monthIndex}-rf`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                    ];
                  })}
                </tr>
                <tr className="border-t border-zinc-200 bg-zinc-50/90 text-xs font-medium text-zinc-800">
                  <td
                    className="sticky left-0 z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    <span className="font-medium">Après amortissement</span>
                  </td>
                  <td
                    className="sticky z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    —
                  </td>
                  <td
                    className="sticky z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    —
                  </td>
                  {months.flatMap((m) => {
                    const euroApres = footerAmortissementByMonth.apres.get(m.monthIndex) ?? 0;
                    return [
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-p1`}
                        className={cn(gridMonthStart, "border-t border-zinc-200 bg-zinc-50/90 px-3 py-2.5")}
                      />,
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-p2`}
                        className={cn("border-t border-zinc-200 bg-zinc-50/90", cellNumForecast)}
                      >
                        <AmountEuro value={euroApres} />
                      </td>,
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-solde`}
                        className="border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-a1`}
                        className="border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-a2`}
                        className="border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-d`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-amort-ap-${m.monthIndex}-rf`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                    ];
                  })}
                </tr>
                <tr className="border-t border-zinc-200 bg-zinc-50/90 text-sm text-zinc-900">
                  <td
                    className="sticky left-0 z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    <span className="font-medium">Avancement prév. cumulé</span>
                  </td>
                  <td
                    className="sticky z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    —
                  </td>
                  <td
                    className="sticky z-30 border-t border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    —
                  </td>
                  {months.flatMap((m) => {
                    const cum = cumForecastProgressByMonth.get(m.monthIndex);
                    return [
                      <td
                        key={`ft-cum-${m.monthIndex}-p1`}
                        className={cn(
                          gridMonthStart,
                          "border-t border-zinc-200 bg-zinc-50/90 px-2 py-2 text-right text-xs font-semibold tabular-nums text-zinc-900",
                        )}
                      >
                        {cum?.cumRatio != null ? <AmountPercentRatio ratio={cum.cumRatio} /> : "—"}
                      </td>,
                      <td
                        key={`ft-cum-${m.monthIndex}-p2`}
                        className={cn("border-t border-zinc-200 bg-zinc-50/90", cellNumForecast)}
                      >
                        <AmountEuro value={cum?.cumEuro ?? 0} />
                      </td>,
                      <td
                        key={`ft-cum-${m.monthIndex}-solde`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-cum-${m.monthIndex}-a1`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-cum-${m.monthIndex}-a2`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-cum-${m.monthIndex}-d`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                      <td
                        key={`ft-cum-${m.monthIndex}-rf`}
                        className="border-t border-zinc-200 bg-zinc-50/80 px-2 py-2 text-center text-[10px] text-zinc-400"
                      >
                        —
                      </td>,
                    ];
                  })}
                </tr>
                <tr className="border-t border-zinc-200 bg-zinc-50/90 text-sm text-zinc-800">
                  <td
                    className="sticky left-0 z-30 border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    <span className="font-medium">Marge brute</span>
                  </td>
                  <td
                    className={cn(
                      "sticky z-30 border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 text-right font-semibold tabular-nums shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                      cellNum,
                    )}
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    <AmountPercentRatio ratio={kpis.grossMarginRatio} />
                  </td>
                  <td
                    className="sticky z-30 border-r border-zinc-200 bg-zinc-50/90 px-3 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    —
                  </td>
                  <td
                    colSpan={months.length * MONTH_GROUP_COLS}
                    className={cn(gridMonthStart, "border-t border-zinc-200 bg-zinc-50/90")}
                    aria-hidden
                  />
                </tr>
                <tr className="border-t border-zinc-200 bg-white text-sm text-zinc-800">
                  <td
                    className="sticky left-0 z-30 border-r border-zinc-200 bg-white px-3 py-2 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{ width: STICKY_WORK_W, minWidth: STICKY_WORK_W }}
                  >
                    <span className="font-medium">Coeff</span>
                  </td>
                  <td
                    className={cn(
                      "sticky z-30 border-r border-zinc-200 bg-white px-3 py-2 text-right font-semibold tabular-nums shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]",
                      cellNum,
                    )}
                    style={{ left: STICKY_LEFT_BUDGET, width: STICKY_BUDGET_W, minWidth: STICKY_BUDGET_W }}
                  >
                    {formatCoefficient(kpis.coefficient)}
                  </td>
                  <td
                    className="sticky z-30 border-r border-zinc-200 bg-white px-3 py-2 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                    style={{
                      left: STICKY_LEFT_ACOMPTE_ST,
                      width: STICKY_ACOMPTE_ST_W,
                      minWidth: STICKY_ACOMPTE_ST_W,
                    }}
                  >
                    —
                  </td>
                  <td
                    colSpan={months.length * MONTH_GROUP_COLS}
                    className={cn(gridMonthStart, "border-t border-zinc-200 bg-white")}
                    aria-hidden
                  />
                </tr>
                {(
                  [
                    {
                      key: "adv-sup-bud",
                      label: "Avancement fournisseur (prévisionnel — budget)",
                      ratio: (mi: number) =>
                        footerMonthTotalsByMonth.get(mi)?.supplierProgressBudgetRatio ?? null,
                    },
                    {
                      key: "adv-sup-act",
                      label: "Avancement fournisseur (réel)",
                      ratio: (mi: number) =>
                        footerMonthTotalsByMonth.get(mi)?.supplierProgressActualRatio ?? null,
                    },
                    {
                      key: "adv-cli-bef",
                      label: "Avancement client (avant acompte)",
                      ratio: (mi: number) =>
                        kpis.footersByMonth.get(mi)?.clientProgressBeforeAdvanceRatio ?? null,
                    },
                    {
                      key: "adv-cli-aft",
                      label: "Avancement client (après acompte)",
                      ratio: (mi: number) =>
                        kpis.footersByMonth.get(mi)?.clientProgressAfterAdvanceRatio ?? null,
                    },
                  ] as const
                ).map((adv) => (
                  <tr
                    key={adv.key}
                    className="border-t border-emerald-200 bg-emerald-50 text-sm text-emerald-950"
                  >
                    <td
                      colSpan={3}
                      className="sticky left-0 z-30 border-r border-emerald-200 bg-emerald-50 px-3 py-2 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)]"
                      style={{ width: STICKY_LEFT_BLOCK_W, minWidth: STICKY_LEFT_BLOCK_W }}
                    >
                      <span className="font-medium leading-snug">{adv.label}</span>
                    </td>
                    {months.map((m) => (
                      <td
                        key={`${adv.key}-m${m.monthIndex}`}
                        colSpan={MONTH_GROUP_COLS}
                        className={cn(
                          gridMonthStart,
                          "border-t border-emerald-200 bg-emerald-50 px-3 py-2 text-right align-middle tabular-nums text-emerald-900",
                        )}
                      >
                        <AmountPercentRatio ratio={adv.ratio(m.monthIndex)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tfoot>
            </table>
            </div>
          </div>
        </div>
      </div>
    </div>
    {persistProjectId && canCreateProjects ? (
      <EditProjectDialog
        open={editProjectOpen}
        onOpenChange={setEditProjectOpen}
        projectId={persistProjectId}
        initialFrame={frame}
        onSaved={onProjectSettingsSaved}
      />
    ) : null}
    {persistProjectId && canCreateProjects ? (
      <DeleteProjectDialog
        open={deleteProjectOpen}
        onOpenChange={setDeleteProjectOpen}
        projectId={persistProjectId}
        projectName={frame.name}
        onDeleted={onProjectDeleted}
      />
    ) : null}
    {persistProjectId && canCreateProjects ? (
      <AddBillingInfoDialog
        open={billingLineParentId != null}
        onOpenChange={(o) => {
          if (!o) setBillingLineParentId(null);
        }}
        projectId={persistProjectId}
        parentId={billingLineParentId ?? ""}
        onCreated={onPersistSuccess}
      />
    ) : null}
    {persistProjectId && canCreateProjects ? (
      <DeleteBillingInfoDialog
        open={billingDeleteWorkItemId != null}
        onOpenChange={(o) => {
          if (!o) setBillingDeleteWorkItemId(null);
        }}
        projectId={persistProjectId}
        workItemId={billingDeleteWorkItemId}
        onDeleted={onPersistSuccess}
      />
    ) : null}
    </CellAuditProvider>
  );
}

/** Lignes de cadrage marché / facturation en tête du tableau (au-dessus des ouvrages). */
function FrameMarketSummaryRows({
  months,
  frame,
  clientAggByMonth,
  theadHeightPx,
}: {
  months: ProjectMonthDefinition[];
  frame: ProjectFinancialFrame;
  clientAggByMonth: Map<number, LeafRollupMonth>;
  theadHeightPx: number;
}) {
  /** Hauteur en px = pas du `calc()` dans `frameMarketSummaryRowTop` (écart sinon = chevauchements). */
  const trFrameStyle: CSSProperties = {
    height: FRAME_SUMMARY_ROW_HEIGHT_PX,
    minHeight: FRAME_SUMMARY_ROW_HEIGHT_PX,
    maxHeight: FRAME_SUMMARY_ROW_HEIGHT_PX,
  };
  const tdStickyLabelCls =
    "sticky left-0 z-[38] border-b border-r border-zinc-200 bg-zinc-50 px-2 py-1 align-middle text-left text-xs font-medium text-zinc-800 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.08)]";
  const tdStickyBudgetCls = cn(
    "sticky z-[38] border-b border-r border-zinc-200 bg-zinc-50 px-2 py-1 align-middle text-right shadow-[4px_0_12px_-4px_rgba(0,0,0,0.08)]",
    cellNum,
  );
  const tdStickyAcompteCls = cn(
    "sticky z-[38] border-b border-r border-zinc-200 bg-zinc-50 px-2 py-1 align-middle text-right shadow-[4px_0_12px_-4px_rgba(0,0,0,0.08)]",
    cellNum,
  );
  const stickyLabelStyle = (rowIndex: number): CSSProperties => ({
    top: frameMarketSummaryRowTop(rowIndex, theadHeightPx),
    left: 0,
    width: STICKY_WORK_W,
    minWidth: STICKY_WORK_W,
  });
  const stickyBudgetStyle = (rowIndex: number): CSSProperties => ({
    top: frameMarketSummaryRowTop(rowIndex, theadHeightPx),
    left: STICKY_LEFT_BUDGET,
    width: STICKY_BUDGET_W,
    minWidth: STICKY_BUDGET_W,
  });
  const stickyAcompteStyle = (rowIndex: number): CSSProperties => ({
    top: frameMarketSummaryRowTop(rowIndex, theadHeightPx),
    left: STICKY_LEFT_ACOMPTE_ST,
    width: STICKY_ACOMPTE_ST_W,
    minWidth: STICKY_ACOMPTE_ST_W,
  });
  const monthStickyTop = (rowIndex: number): CSSProperties => ({
    top: frameMarketSummaryRowTop(rowIndex, theadHeightPx),
  });
  const tdMonthDashCls =
    "sticky z-[37] border-b border-zinc-200 bg-zinc-50 px-1 py-1 align-middle text-center text-[9px] leading-tight text-zinc-400 sm:px-1.5 sm:text-[10px]";
  const tdMonthNumCls =
    "sticky z-[37] border-b border-zinc-200 bg-zinc-50 px-1 py-1 align-middle text-[0.78rem] leading-tight sm:px-1.5 sm:text-[0.8125rem]";

  const pctFacturationVsMarche = marketSharePercentFromEuroLine(
    frame.totalMarketEuro,
    frame.monthlyClientBillingEuro,
  );
  const pctTsVsMarche = marketSharePercentFromEuroLine(frame.totalMarketEuro, frame.additionalWorksEuro);
  /** Total facturation prévue sur la période (montant mensuel × nombre de mois). */
  const totalFacturationPrevEuro = frame.monthlyClientBillingEuro * months.length;

  const monthCellsDash = (keyPrefix: string, rowIndex: number, blank = false) =>
    months.flatMap((m) => {
      const top = monthStickyTop(rowIndex);
      const empty = blank ? "\u00a0" : "—";
      return [
        <td key={`${keyPrefix}-${m.monthIndex}-p1`} className={cn(gridMonthStart, tdMonthDashCls)} style={top}>
          {empty}
        </td>,
        <td key={`${keyPrefix}-${m.monthIndex}-p2`} className={tdMonthDashCls} style={top}>
          {empty}
        </td>,
        <td key={`${keyPrefix}-${m.monthIndex}-solde`} className={tdMonthDashCls} style={top}>
          {empty}
        </td>,
        <td key={`${keyPrefix}-${m.monthIndex}-a1`} className={tdMonthDashCls} style={top}>
          {empty}
        </td>,
        <td key={`${keyPrefix}-${m.monthIndex}-a2`} className={tdMonthDashCls} style={top}>
          {empty}
        </td>,
        <td key={`${keyPrefix}-${m.monthIndex}-d`} className={tdMonthDashCls} style={top}>
          {empty}
        </td>,
        <td key={`${keyPrefix}-${m.monthIndex}-rf`} className={tdMonthDashCls} style={top}>
          {empty}
        </td>,
      ];
    });

  const monthCellsFacturation = (rowIndex: number) =>
    months.flatMap((m) => {
      const top = monthStickyTop(rowIndex);
      const pctReelMarche = marketSharePercentFromEuroLine(
        frame.totalMarketEuro,
        clientAggByMonth.get(m.monthIndex)?.actualClientInvoicedExVatEuro ?? 0,
      );
      return [
        <td key={`fact-${m.monthIndex}-p1`} className={cn(tdMonthNumCls, cellNumForecastMonthStart)} style={top}>
          <AmountPercentHundred value={pctFacturationVsMarche} />
        </td>,
        <td key={`fact-${m.monthIndex}-p2`} className={cn(tdMonthNumCls, cellNumForecastBorderL)} style={top}>
          <AmountEuro value={frame.monthlyClientBillingEuro} />
        </td>,
        <td key={`fact-${m.monthIndex}-solde`} className={cn(tdMonthNumCls, cellNumSolde)} style={top}>
          {"\u00a0"}
        </td>,
        <td key={`fact-${m.monthIndex}-a1`} className={cn(tdMonthNumCls, cellNumActual)} style={top}>
          <AmountPercentHundred value={pctReelMarche} />
        </td>,
        <td key={`fact-${m.monthIndex}-a2`} className={tdMonthDashCls} style={top}>
          —
        </td>,
        <td key={`fact-${m.monthIndex}-d`} className={tdMonthDashCls} style={top}>
          —
        </td>,
        <td key={`fact-${m.monthIndex}-rf`} className={tdMonthDashCls} style={top}>
          —
        </td>,
      ];
    });

  const monthCellsTs = (rowIndex: number) =>
    months.flatMap((m) => {
      const top = monthStickyTop(rowIndex);
      return [
        <td key={`ts-${m.monthIndex}-p1`} className={cn(tdMonthNumCls, cellNumForecastMonthStart)} style={top}>
          <AmountPercentHundred value={pctTsVsMarche} />
        </td>,
        <td key={`ts-${m.monthIndex}-p2`} className={cn(tdMonthNumCls, cellNumForecastBorderL)} style={top}>
          —
        </td>,
        <td key={`ts-${m.monthIndex}-solde`} className={cn(tdMonthNumCls, cellNumSolde)} style={top}>
          {"\u00a0"}
        </td>,
        <td key={`ts-${m.monthIndex}-a1`} className={cn(tdMonthNumCls, cellNumActual)} style={top}>
          <AmountPercentHundred value={0} />
        </td>,
        <td key={`ts-${m.monthIndex}-a2`} className={tdMonthDashCls} style={top}>
          —
        </td>,
        <td key={`ts-${m.monthIndex}-d`} className={tdMonthDashCls} style={top}>
          —
        </td>,
        <td key={`ts-${m.monthIndex}-rf`} className={tdMonthDashCls} style={top}>
          —
        </td>,
      ];
    });

  return (
    <>
      <tr style={trFrameStyle}>
        <td className={tdStickyLabelCls} style={stickyLabelStyle(0)}>
          Facturation mensuelle client
        </td>
        <td className={tdStickyBudgetCls} style={stickyBudgetStyle(0)}>
          <AmountEuro value={totalFacturationPrevEuro} />
        </td>
        <td className={tdStickyAcompteCls} style={stickyAcompteStyle(0)}>
          {"\u00a0"}
        </td>
        {monthCellsFacturation(0)}
      </tr>
      <tr style={trFrameStyle}>
        <td className={tdStickyLabelCls} style={stickyLabelStyle(1)}>
          TS
        </td>
        <td className={tdStickyBudgetCls} style={stickyBudgetStyle(1)}>
          <AmountEuro value={frame.additionalWorksEuro} />
        </td>
        <td className={tdStickyAcompteCls} style={stickyAcompteStyle(1)}>
          {"\u00a0"}
        </td>
        {monthCellsTs(1)}
      </tr>
      <tr style={trFrameStyle}>
        <td className={tdStickyLabelCls} style={stickyLabelStyle(2)}>
          MARCHE TOTAL
        </td>
        <td className={tdStickyBudgetCls} style={stickyBudgetStyle(2)}>
          <AmountEuro value={frame.totalMarketEuro} />
        </td>
        <td className={tdStickyAcompteCls} style={stickyAcompteStyle(2)}>
          {"\u00a0"}
        </td>
        {monthCellsDash("tm", 2)}
      </tr>
      <tr style={trFrameStyle}>
        <td className={tdStickyLabelCls} style={stickyLabelStyle(3)}>
          %
        </td>
        <td className={tdStickyBudgetCls} style={stickyBudgetStyle(3)}>
          {"\u00a0"}
        </td>
        <td className={tdStickyAcompteCls} style={stickyAcompteStyle(3)}>
          {"\u00a0"}
        </td>
        {monthCellsDash("pct", 3, true)}
      </tr>
      <tr style={trFrameStyle}>
        <td className={tdStickyLabelCls} style={stickyLabelStyle(4)}>
          Accompte de démarrage
        </td>
        <td className={tdStickyBudgetCls} style={stickyBudgetStyle(4)}>
          <AmountEuro value={frame.startingAdvanceEuro} />
        </td>
        <td className={tdStickyAcompteCls} style={stickyAcompteStyle(4)}>
          {"\u00a0"}
        </td>
        {monthCellsDash("adv", 4)}
      </tr>
      <tr className="shadow-[0_4px_6px_-2px_rgba(0,0,0,0.06)]" style={trFrameStyle}>
        <td className={tdStickyLabelCls} style={stickyLabelStyle(5)}>
          Total facturé HT
        </td>
        <td className={tdStickyBudgetCls} style={stickyBudgetStyle(5)}>
          <AmountEuro value={frame.totalBillableExVatEuro} />
        </td>
        <td className={tdStickyAcompteCls} style={stickyAcompteStyle(5)}>
          {"\u00a0"}
        </td>
        {monthCellsDash("ht", 5)}
      </tr>
    </>
  );
}

/** Lignes caisse client (prév. / réel par mois) — même formules que le bas du tableau. */
function ClientCashflowHeaderRows({
  months,
  frame,
  clientAggByMonth,
}: {
  months: ProjectMonthDefinition[];
  frame: ProjectFinancialFrame;
  clientAggByMonth: Map<number, LeafRollupMonth>;
}) {
  const tdStickyLabel =
    "sticky left-0 z-30 border-b border-r border-zinc-200 bg-zinc-50/90 px-2 py-1.5 text-left text-[11px] font-medium text-zinc-800 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)] sm:px-3 sm:py-2 sm:text-xs";
  const tdStickyBudget = cn(
    "sticky z-30 border-b border-r border-zinc-200 bg-zinc-50/90 px-1.5 py-1.5 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)] sm:px-2 sm:py-2",
    cellNum,
  );
  const tdStickyAcompte = cn(
    "sticky z-30 border-b border-r border-zinc-200 bg-zinc-50/90 px-1.5 py-1.5 text-center text-zinc-400 shadow-[4px_0_12px_-4px_rgba(0,0,0,0.06)] sm:px-2 sm:py-2",
    cellNum,
  );
  const tdMonthDashCls = "border-b border-zinc-200 bg-zinc-50/90 px-1.5 py-1.5 text-center text-[9px] text-zinc-400 sm:px-2 sm:py-2 sm:text-[10px]";
  const tdMonthNumCls = "border-b border-zinc-200 bg-zinc-50/90 px-1.5 py-1.5 sm:px-2 sm:py-2";
  const stickyLabelStyle: CSSProperties = {
    left: 0,
    width: STICKY_WORK_W,
    minWidth: STICKY_WORK_W,
  };
  const stickyBudgetStyle: CSSProperties = {
    left: STICKY_LEFT_BUDGET,
    width: STICKY_BUDGET_W,
    minWidth: STICKY_BUDGET_W,
  };
  const stickyAcompteStyle: CSSProperties = {
    left: STICKY_LEFT_ACOMPTE_ST,
    width: STICKY_ACOMPTE_ST_W,
    minWidth: STICKY_ACOMPTE_ST_W,
  };

  const rows = [
    {
      key: "cf-ht",
      label: "Somme à percevoir HT",
      prevEuro: frame.monthlyClientBillingEuro,
      reelEuro: (mi: number) => clientAggByMonth.get(mi)?.actualClientInvoicedExVatEuro ?? 0,
    },
    {
      key: "cf-ttc",
      label: "Somme à percevoir TTC",
      prevEuro: htVersTtc(frame.monthlyClientBillingEuro),
      reelEuro: (mi: number) => htVersTtc(clientAggByMonth.get(mi)?.actualClientInvoicedExVatEuro ?? 0),
    },
    {
      key: "cf-rg",
      label: "RG 5 % sur le TTC",
      prevEuro: rgSurTtc(htVersTtc(frame.monthlyClientBillingEuro)),
      reelEuro: (mi: number) =>
        rgSurTtc(htVersTtc(clientAggByMonth.get(mi)?.actualClientInvoicedExVatEuro ?? 0)),
    },
    {
      key: "cf-enc",
      label: "Somme à encaisser TTC",
      prevEuro: sommeEncaisserTtc(htVersTtc(frame.monthlyClientBillingEuro)),
      reelEuro: (mi: number) =>
        sommeEncaisserTtc(htVersTtc(clientAggByMonth.get(mi)?.actualClientInvoicedExVatEuro ?? 0)),
    },
  ] as const;

  return (
    <>
      {rows.map((row, idx) => {
        const lastCashflowRow = idx === rows.length - 1;
        const cashflowRowBottom = lastCashflowRow ? "!border-b-2 !border-zinc-300" : "";
        return (
        <tr key={row.key}>
          <td className={cn(tdStickyLabel, cashflowRowBottom)} style={stickyLabelStyle}>
            {row.label}
          </td>
          <td className={cn(tdStickyBudget, cashflowRowBottom)} style={stickyBudgetStyle}>
            —
          </td>
          <td className={cn(tdStickyAcompte, cashflowRowBottom)} style={stickyAcompteStyle}>
            —
          </td>
          {months.flatMap((m) => {
            const prevEuro = row.prevEuro;
            const reelEuro = row.reelEuro(m.monthIndex);
            return [
              <td key={`${row.key}-${m.monthIndex}-p1`} className={cn(gridMonthStart, tdMonthDashCls, cashflowRowBottom)}>
                —
              </td>,
              <td key={`${row.key}-${m.monthIndex}-p2`} className={cn(tdMonthNumCls, cellNumForecastBorderL, cashflowRowBottom)}>
                <AmountEuro value={prevEuro} />
              </td>,
              <td key={`${row.key}-${m.monthIndex}-solde`} className={cn(tdMonthDashCls, cashflowRowBottom)}>
                —
              </td>,
              <td key={`${row.key}-${m.monthIndex}-a1`} className={cn(tdMonthDashCls, cashflowRowBottom)}>
                —
              </td>,
              <td key={`${row.key}-${m.monthIndex}-a2`} className={cn(tdMonthNumCls, cellNumActual, cashflowRowBottom)}>
                <AmountEuro value={reelEuro} />
              </td>,
              <td key={`${row.key}-${m.monthIndex}-d`} className={cn(tdMonthDashCls, cashflowRowBottom)}>
                —
              </td>,
              <td key={`${row.key}-${m.monthIndex}-rf`} className={cn(tdMonthDashCls, cashflowRowBottom)}>
                —
              </td>,
            ];
          })}
        </tr>
        );
      })}
    </>
  );
}

function MonthSubHeaders({
  monthKey,
  forecastLocked,
  forecastLockedByCumulative,
  actualLocked,
}: {
  monthKey: number;
  forecastLocked: boolean;
  /** Cumul des mois précédents ≥ 100 % budget travaux — prévisionnel non saisissable pour ce mois. */
  forecastLockedByCumulative: boolean;
  actualLocked: boolean;
}) {
  const thSticky = cn(
    "whitespace-nowrap border-b border-r border-zinc-200 px-1 py-1.5 text-right text-[9px] font-semibold leading-tight tabular-nums sm:px-1.5 sm:py-2 sm:text-[10px]",
  );
  const thStickyStyle = (): CSSProperties => ({
    minWidth: COL_MIN_PX,
  });
  const forecastZoneLocked = forecastLocked || forecastLockedByCumulative;
  const thForecast = cn(
    thSticky,
    "bg-violet-50 text-violet-950",
    forecastZoneLocked && "bg-violet-100 text-violet-900",
  );
  const thSolde = cn(
    thSticky,
    "bg-amber-50 text-amber-950",
    (forecastLocked || actualLocked) && "bg-amber-100 text-amber-900",
  );
  const thActual = cn(thSticky, "bg-sky-50 text-sky-950", actualLocked && "bg-sky-100 text-sky-900");
  const thDerived = cn(
    thSticky,
    "bg-zinc-50 text-zinc-700",
    (forecastLocked || actualLocked) && "bg-zinc-100 text-zinc-500",
  );
  return [
    <th key={`${monthKey}-p1`} className={cn(gridMonthStart, thForecast)} style={thStickyStyle()}>
      <span className="block leading-tight">Prév. %</span>
      <span className="mt-0.5 block text-[9px] font-normal leading-tight text-violet-700/85">feuille</span>
    </th>,
    <th key={`${monthKey}-p2`} className={thForecast} style={thStickyStyle()}>
      <span className="block leading-tight">Prév. €</span>
      <span className="mt-0.5 block text-[9px] font-normal leading-tight text-violet-700/85">dérivé</span>
    </th>,
    <th key={`${monthKey}-solde`} className={thSolde} style={thStickyStyle()}>
      <span className="block leading-tight">
        Solde acompte
        <br />
        à amortir
      </span>
    </th>,
    <th key={`${monthKey}-a1`} className={thActual} style={thStickyStyle()}>
      Réel %
    </th>,
    <th key={`${monthKey}-a2`} className={thActual} style={thStickyStyle()}>
      Réel €
    </th>,
    <th key={`${monthKey}-d`} className={thDerived} style={thStickyStyle()}>
      Écart €
    </th>,
    <th key={`${monthKey}-rf`} className={thDerived} style={thStickyStyle()}>
      RàF €
    </th>,
  ];
}

function InactiveMonthCells({
  colSpan,
  message,
  rowBg,
}: {
  colSpan: number;
  message: string;
  rowBg: string;
}) {
  return (
    <td
      colSpan={colSpan}
      className={cn(
        gridMonthStart,
        "px-2 py-2 text-center text-[11px] italic text-zinc-400 sm:px-3 sm:py-3 sm:text-xs",
        rowBg,
        "group-hover:bg-zinc-100/95",
      )}
    >
      {message}
    </td>
  );
}
