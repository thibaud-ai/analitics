"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function DeleteProjectDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  onDeleted?: () => void | Promise<void>;
}) {
  const { open, onOpenChange, projectId, projectName, onDeleted } = props;
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string; detail?: string; hint?: string };
      if (!res.ok) {
        const parts = [data.error, data.detail, data.hint].filter(
          (x): x is string => typeof x === "string" && x.length > 0,
        );
        throw new Error(parts.length > 0 ? parts.join(" — ") : "Suppression impossible");
      }
      onOpenChange(false);
      await onDeleted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-900">
            <Trash2 className="size-5 shrink-0" aria-hidden />
            Supprimer le chantier ?
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-600">
            Cette action est <strong>irréversible</strong> : tout le tableau de bord, les lignes d’ouvrage et les données
            mensuelles du chantier « <span className="font-medium text-slate-900">{projectName}</span> » seront
            définitivement supprimés.
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={deleting} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            className="bg-red-600 text-white hover:bg-red-700"
            disabled={deleting}
            onClick={() => void handleConfirm()}
          >
            {deleting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Suppression…
              </>
            ) : (
              "Supprimer définitivement"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
