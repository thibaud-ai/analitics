"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { CellAuditEdit, CellAuditMap } from "@/lib/audit/cell-audit-types";
import { appendAuditEntry, mergeSeedWithStored } from "@/lib/audit/cell-audit-storage";

type CellAuditContextValue = {
  getHistory: (key: string) => CellAuditEdit[];
  recordCellEdit: (params: {
    auditKey: string;
    fieldLabel: string;
    previousLabel: string;
    newLabel: string;
  }) => Promise<void>;
};

const CellAuditContext = createContext<CellAuditContextValue | null>(null);

export function CellAuditProvider(props: { projectKey: string; seed: CellAuditMap; children: ReactNode }) {
  const { projectKey, seed, children } = props;
  const [map, setMap] = useState<CellAuditMap>(() => mergeSeedWithStored(projectKey, seed));

  const getHistory = useCallback((key: string): CellAuditEdit[] => map[key] ?? [], [map]);

  const recordCellEdit = useCallback(
    async (params: {
      auditKey: string;
      fieldLabel: string;
      previousLabel: string;
      newLabel: string;
    }) => {
      let firstName = "Utilisateur";
      let lastName = "";
      let photoUrl: string | null = null;
      try {
        const r = await fetch("/api/auth/me");
        if (r.ok) {
          const d = (await r.json()) as {
            user?: {
              firstName?: string | null;
              lastName?: string | null;
              name?: string | null;
              imageUrl?: string | null;
            };
          };
          const u = d.user;
          if (u) {
            if (u.firstName != null || u.lastName != null) {
              firstName = u.firstName ?? "";
              lastName = u.lastName ?? "";
            } else if (u.name) {
              const parts = u.name.trim().split(/\s+/);
              firstName = parts[0] ?? "Utilisateur";
              lastName = parts.slice(1).join(" ");
            }
            photoUrl = u.imageUrl ?? null;
          }
        }
      } catch {
        /* ignore */
      }

      const edit: CellAuditEdit = {
        id: crypto.randomUUID(),
        atIso: new Date().toISOString(),
        firstName: firstName.trim() || "Utilisateur",
        lastName: lastName.trim(),
        photoUrl,
        fieldLabel: params.fieldLabel,
        previousLabel: params.previousLabel,
        newLabel: params.newLabel,
      };

      appendAuditEntry(projectKey, params.auditKey, edit);
      setMap((prev) => ({
        ...prev,
        [params.auditKey]: [...(prev[params.auditKey] ?? []), edit],
      }));
    },
    [projectKey],
  );

  const value = useMemo<CellAuditContextValue>(
    () => ({
      getHistory,
      recordCellEdit,
    }),
    [getHistory, recordCellEdit],
  );

  return <CellAuditContext.Provider value={value}>{children}</CellAuditContext.Provider>;
}

export function useCellAuditHistory(auditKey: string): CellAuditEdit[] {
  const ctx = useContext(CellAuditContext);
  if (!ctx) return [];
  return ctx.getHistory(auditKey);
}

export function useCellAudit(): CellAuditContextValue | null {
  return useContext(CellAuditContext);
}
