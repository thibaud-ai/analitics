import { addMonths, format } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import type { ProjectMonthDefinition } from "@/lib/domain/project-dashboard";
import type { Locale } from "date-fns";

/**
 * Génère les mois du chantier : Mois 1 = mois calendaire de démarrage.
 * @param language `en` aligne les libellés sur la maquette BuildTracker (ex. "Month 1 (Feb 2025)").
 */
export function buildProjectMonthDefinitions(
  startDateIso: string,
  forecastMonthCount: number,
  language: "fr" | "en" = "fr",
): ProjectMonthDefinition[] {
  const start = new Date(startDateIso);
  const out: ProjectMonthDefinition[] = [];
  const locale: Locale = language === "en" ? enUS : fr;
  for (let i = 0; i < forecastMonthCount; i++) {
    const d = addMonths(start, i);
    const monthIndex = i + 1;
    const label =
      language === "en"
        ? `Month ${monthIndex} (${format(d, "MMM yyyy", { locale })})`
        : `Mois ${monthIndex} (${format(d, "LLL yyyy", { locale })})`;
    out.push({
      monthIndex,
      label,
      periodStartIso: d.toISOString(),
    });
  }
  return out;
}
