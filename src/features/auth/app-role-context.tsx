"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  APP_ROLE_LABELS,
  DEFAULT_APP_ROLE,
  type AppRole,
  canCreateProjects,
  canEditActual,
  canEditForecast,
  isFieldEditableByRole,
  parseAppRole,
} from "@/lib/auth/app-role";
import type { CellAuditFieldKey } from "@/lib/audit/cell-audit-types";

type AppRoleContextValue = {
  role: AppRole;
  setRole: (role: AppRole) => Promise<void>;
  ready: boolean;
  canCreateProjects: boolean;
  canEditForecast: boolean;
  canEditActual: boolean;
  isFieldEditable: (fieldKey: CellAuditFieldKey) => boolean;
  label: string;
};

const AppRoleContext = createContext<AppRoleContextValue | null>(null);

export function AppRoleProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<AppRole>(DEFAULT_APP_ROLE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const me = await fetch("/api/auth/me");
        if (me.ok) {
          const data = (await me.json()) as { user?: { appRole?: string } };
          if (data?.user?.appRole) {
            if (!cancelled) {
              setRoleState(parseAppRole(data.user.appRole));
              setReady(true);
            }
            return;
          }
        }
      } catch {
        /* fallback cookie */
      }
      try {
        const r = await fetch("/api/auth/role");
        const d = (await r.json()) as { role?: string };
        if (!cancelled) {
          setRoleState(parseAppRole(d.role));
          setReady(true);
        }
      } catch {
        if (!cancelled) setReady(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const setRole = useCallback(async (next: AppRole) => {
    const res = await fetch("/api/auth/role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: next }),
    });
    const data = (await res.json()) as { role?: AppRole };
    if (data.role) setRoleState(data.role);
  }, []);

  const value = useMemo<AppRoleContextValue>(
    () => ({
      role,
      setRole,
      ready,
      canCreateProjects: canCreateProjects(role),
      canEditForecast: canEditForecast(role),
      canEditActual: canEditActual(role),
      isFieldEditable: (fieldKey: CellAuditFieldKey) => isFieldEditableByRole(role, fieldKey),
      label: APP_ROLE_LABELS[role],
    }),
    [role, setRole, ready],
  );

  return <AppRoleContext.Provider value={value}>{children}</AppRoleContext.Provider>;
}

export function useAppRole(): AppRoleContextValue {
  const ctx = useContext(AppRoleContext);
  if (!ctx) {
    throw new Error("useAppRole doit être utilisé sous AppRoleProvider");
  }
  return ctx;
}
