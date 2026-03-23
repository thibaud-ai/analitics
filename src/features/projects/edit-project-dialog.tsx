"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProjectFinancialFrame } from "@/lib/domain/project-dashboard";
import { formatEuroReadable } from "@/lib/formatters/money";
import { createProjectSchema } from "@/lib/projects/create-project-schema";
import { cn } from "@/lib/utils";

type FormFields = {
  name: string;
  clientName: string;
  startDateIso: string;
  forecastMonthCount: string;
  monthlyClientBillingEuro: string;
  additionalWorksEuro: string;
  startingAdvanceEuro: string;
};

function parseEuroField(raw: string): number {
  if (raw.trim() === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function frameToForm(f: ProjectFinancialFrame): FormFields {
  return {
    name: f.name,
    clientName: f.clientName,
    startDateIso: f.startDateIso,
    forecastMonthCount: String(f.forecastMonthCount),
    monthlyClientBillingEuro: String(f.monthlyClientBillingEuro),
    additionalWorksEuro: String(f.additionalWorksEuro),
    startingAdvanceEuro: String(f.startingAdvanceEuro),
  };
}

export function EditProjectDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  initialFrame: ProjectFinancialFrame;
  onSaved?: () => void | Promise<void>;
}) {
  const { open, onOpenChange, projectId, initialFrame, onSaved } = props;
  const [form, setForm] = useState<FormFields>(() => frameToForm(initialFrame));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(frameToForm(initialFrame));
    setError(null);
  }, [open, initialFrame]);

  const totalMarketEuroComputed = useMemo(() => {
    const m = parseEuroField(form.monthlyClientBillingEuro);
    const ts = parseEuroField(form.additionalWorksEuro);
    if (Number.isNaN(m) || Number.isNaN(ts)) return NaN;
    return m + ts;
  }, [form.monthlyClientBillingEuro, form.additionalWorksEuro]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const parsed = createProjectSchema.safeParse({
        name: form.name,
        clientName: form.clientName,
        startDateIso: form.startDateIso,
        forecastMonthCount: form.forecastMonthCount === "" ? NaN : Number(form.forecastMonthCount),
        monthlyClientBillingEuro: parseEuroField(form.monthlyClientBillingEuro),
        additionalWorksEuro: parseEuroField(form.additionalWorksEuro),
        totalMarketEuro: totalMarketEuroComputed,
        startingAdvanceEuro: parseEuroField(form.startingAdvanceEuro),
      });
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message ?? "Données invalides.";
        setError(msg);
        return;
      }

      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: unknown;
        detail?: string;
        hint?: string;
      };
      if (!res.ok) {
        if (res.status === 403 && data.error != null && typeof data.error === "string") {
          setError(data.error);
          return;
        }
        if (res.status === 404) {
          setError(typeof data.error === "string" ? data.error : "Projet introuvable.");
          return;
        }
        if (res.status === 400 && data.error != null) {
          setError(typeof data.error === "string" ? data.error : JSON.stringify(data.error));
          return;
        }
        const parts = [data.error, data.detail, data.hint].filter(
          (x): x is string => typeof x === "string" && x.length > 0,
        );
        if (parts.length > 0) {
          setError(parts.join(" "));
        } else {
          setError("Enregistrement impossible. Réessayez.");
        }
        return;
      }
      onOpenChange(false);
      await onSaved?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Modifier le chantier</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-2 sm:grid-cols-2 sm:gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ep-name">Nom du chantier</Label>
              <Input
                id="ep-name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="ep-client">Client</Label>
              <Input
                id="ep-client"
                required
                value={form.clientName}
                onChange={(e) => setForm((f) => ({ ...f, clientName: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ep-start">Date de début</Label>
              <Input
                id="ep-start"
                type="date"
                required
                value={form.startDateIso}
                onChange={(e) => setForm((f) => ({ ...f, startDateIso: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ep-months">Nombre de mois (prévision)</Label>
              <Input
                id="ep-months"
                type="number"
                min={1}
                max={48}
                required
                value={form.forecastMonthCount}
                onChange={(e) => setForm((f) => ({ ...f, forecastMonthCount: e.target.value }))}
              />
            </div>
          </div>
          <div className="border-t border-slate-100 pt-2">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Cadrage financier (€)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ep-mcb">Facturation mensuelle client</Label>
                <Input
                  id="ep-mcb"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={form.monthlyClientBillingEuro}
                  onChange={(e) => setForm((f) => ({ ...f, monthlyClientBillingEuro: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ep-add">Travaux supplémentaires</Label>
                <Input
                  id="ep-add"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={form.additionalWorksEuro}
                  onChange={(e) => setForm((f) => ({ ...f, additionalWorksEuro: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ep-tm">Total marché</Label>
                <div
                  id="ep-tm"
                  role="status"
                  aria-live="polite"
                  className={cn(
                    "rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-right text-sm tabular-nums text-slate-900",
                    Number.isNaN(totalMarketEuroComputed) && "text-slate-400",
                  )}
                >
                  {Number.isNaN(totalMarketEuroComputed) ? "—" : formatEuroReadable(totalMarketEuroComputed)}
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ep-adv">Acompte de démarrage</Label>
                <Input
                  id="ep-adv"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={form.startingAdvanceEuro}
                  onChange={(e) => setForm((f) => ({ ...f, startingAdvanceEuro: e.target.value }))}
                />
              </div>
            </div>
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
