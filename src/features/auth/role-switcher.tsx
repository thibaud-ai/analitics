"use client";

import { APP_ROLE_HINTS, APP_ROLE_LABELS, APP_ROLES, parseAppRole } from "@/lib/auth/app-role";
import { useAppRole } from "@/features/auth/app-role-context";
import { cn } from "@/lib/utils";

export function RoleSwitcher({ className, collapsed }: { className?: string; collapsed?: boolean }) {
  const { role, setRole } = useAppRole();

  if (collapsed) {
    return (
      <div className={cn("rounded-lg border border-slate-200 bg-slate-50/90 p-1.5", className)}>
        <label htmlFor="app-role-select-collapsed" className="sr-only">
          Votre rôle
        </label>
        <select
          id="app-role-select-collapsed"
          className="w-full rounded-md border border-slate-200 bg-white px-0.5 py-1.5 text-[10px] font-medium leading-tight text-slate-800 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
          title={`Rôle : ${APP_ROLE_LABELS[role]}`}
          value={role}
          onChange={(e) => void setRole(parseAppRole(e.target.value))}
        >
          {APP_ROLES.map((r) => (
            <option key={r} value={r}>
              {APP_ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg border border-slate-200 bg-slate-50/90 p-2.5", className)}>
      <label htmlFor="app-role-select" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        Votre rôle
      </label>
      <select
        id="app-role-select"
        className="w-full rounded-md border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-800 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
        value={role}
        onChange={(e) => void setRole(parseAppRole(e.target.value))}
      >
        {APP_ROLES.map((r) => (
          <option key={r} value={r}>
            {APP_ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      <p className="mt-2 text-[10px] leading-snug text-slate-500">{APP_ROLE_HINTS[role]}</p>
    </div>
  );
}
