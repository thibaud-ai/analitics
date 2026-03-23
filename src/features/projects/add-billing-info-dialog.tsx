"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseFrenchNumber } from "@/lib/formatters/parse-number";

export function AddBillingInfoDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  parentId: string;
  onCreated?: () => void | Promise<void>;
}) {
  const { open, onOpenChange, projectId, parentId, onCreated } = props;
  const [name, setName] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setAmountRaw("");
    setError(null);
  }, [open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!parentId) return;
    const t = name.trim();
    if (!t) {
      setError("Nom requis.");
      return;
    }
    const n = parseFrenchNumber(amountRaw.trim() === "" ? "0" : amountRaw);
    if (n === null) {
      setError("Montant invalide");
      return;
    }
    if (n < 0) {
      setError("Le montant doit être positif ou nul.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/work-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentId, title: t, acompteStEuro: n }),
      });
      const data = (await res.json()) as { error?: string; detail?: string; hint?: string };
      if (!res.ok) {
        const parts = [data.error, data.detail, data.hint].filter(
          (x): x is string => typeof x === "string" && x.length > 0,
        );
        throw new Error(parts.length > 0 ? parts.join(" — ") : "Création impossible");
      }
      onOpenChange(false);
      await onCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Information de facturation</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bil-name">Nom</Label>
            <Input
              id="bil-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Libellé"
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bil-amt">Montant</Label>
            <Input
              id="bil-amt"
              value={amountRaw}
              onChange={(e) => setAmountRaw(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
            />
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button type="submit" disabled={submitting || !parentId}>
              {submitting ? "Création…" : "Créer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
