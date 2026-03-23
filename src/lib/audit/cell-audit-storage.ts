import type { CellAuditEdit, CellAuditMap } from "./cell-audit-types";

export function storageKey(projectKey: string): string {
  return `buildtracker:cell-audit:${projectKey}`;
}

export function loadStoredAudit(projectKey: string): CellAuditMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(storageKey(projectKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CellAuditMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function mergeSeedWithStored(projectKey: string, seed: CellAuditMap): CellAuditMap {
  const stored = loadStoredAudit(projectKey);
  const out: CellAuditMap = { ...seed };
  for (const [k, v] of Object.entries(stored)) {
    if (Array.isArray(v) && v.length > 0) {
      out[k] = v;
    }
  }
  return out;
}

/** Ajoute une entrée d’historique et persiste dans localStorage. */
export function appendAuditEntry(projectKey: string, auditKey: string, edit: CellAuditEdit): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadStoredAudit(projectKey);
    const list = current[auditKey] ?? [];
    const next: CellAuditMap = { ...current, [auditKey]: [...list, edit] };
    localStorage.setItem(storageKey(projectKey), JSON.stringify(next));
  } catch {
    /* quota ou mode privé */
  }
}
