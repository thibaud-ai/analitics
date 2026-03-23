"use client";

import type { CSSProperties, ReactNode } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { CellAuditEdit } from "@/lib/audit/cell-audit-types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useCellAuditHistory } from "@/features/projects/cell-audit-context";

function Avatar({ edit }: { edit: CellAuditEdit }) {
  const initials = `${edit.firstName[0] ?? ""}${edit.lastName[0] ?? ""}`.toUpperCase();
  if (edit.photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- URLs externes démo (Unsplash)
      <img
        src={edit.photoUrl}
        alt=""
        className="size-9 shrink-0 rounded-full object-cover"
        width={36}
        height={36}
      />
    );
  }
  return (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
      {initials}
    </div>
  );
}

export function CellAuditIndicator(props: {
  history: CellAuditEdit[];
  className?: string;
}) {
  const { history, className } = props;
  if (history.length === 0) return null;

  const ordered = [...history].sort((a, b) => new Date(a.atIso).getTime() - new Date(b.atIso).getTime());

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "absolute z-10 size-2.5 shrink-0 rounded-full bg-blue-600 shadow-sm ring-2 ring-white",
            "hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1",
            className,
          )}
          aria-label="Afficher l’historique des modifications de cette cellule"
          aria-haspopup="dialog"
        />
      </PopoverTrigger>
      <PopoverContent side="left" align="start" className="max-w-sm border-slate-200 p-0">
        <div className="border-b border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Historique des modifications</p>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
          <ul className="space-y-3">
            {[...ordered].reverse().map((e) => (
              <li key={e.id} className="rounded-md border border-slate-100 bg-white p-2.5">
                <div className="flex gap-2.5">
                  <Avatar edit={e} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {e.firstName} {e.lastName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {format(new Date(e.atIso), "d MMMM yyyy à HH:mm", { locale: fr })}
                    </p>
                    <p className="mt-1.5 text-xs leading-snug text-slate-700">
                      <span className="text-slate-500">{e.fieldLabel}</span>
                      {" : "}
                      <span className="text-slate-500 line-through decoration-slate-300">{e.previousLabel}</span>
                      {" → "}
                      <span className="font-semibold tabular-nums text-slate-900">{e.newLabel}</span>
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const READ_ONLY_TITLE =
  "Lecture seule — votre rôle ne permet pas de modifier cette zone (les futures saisies seront bloquées de la même façon).";

/** Cellule numérique avec point bleu si un historique d’audit existe pour cette clé. */
export function AuditedTableCell(props: {
  auditKey: string;
  rowBg?: string;
  className?: string;
  style?: CSSProperties;
  /** Indique que la cellule est hors périmètre d’édition pour le rôle courant (indication visuelle). */
  readOnly?: boolean;
  children: ReactNode;
}) {
  const { auditKey, rowBg, className, style, readOnly, children } = props;
  const history = useCellAuditHistory(auditKey);
  return (
    <td
      className={cn(
        "relative",
        rowBg,
        "group-hover:bg-slate-100",
        className,
      )}
      style={style}
      title={readOnly ? READ_ONLY_TITLE : undefined}
    >
      {children}
      <CellAuditIndicator history={history} className="right-1 top-2" />
    </td>
  );
}
