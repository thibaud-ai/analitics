/** Interprète une saisie type « 12 345,67 » ou « 12.5 ». */
export function parseFrenchNumber(raw: string): number | null {
  const t = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
