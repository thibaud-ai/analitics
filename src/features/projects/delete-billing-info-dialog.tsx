"use client";

import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function DeleteBillingInfoDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  workItemId: string | null;
  onDeleted?: () => void | Promise<void>;
}) {
  const { open, onOpenChange, projectId, workItemId, onDeleted } = props;
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  async function handleConfirm() {
    if (!workItemId) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/work-items/${workItemId}`, { method: "DELETE" });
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
            Supprimer l’information de facturation ?
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-600">
            La ligne « A facturer après acompte » associée sera aussi supprimée. Cette action est irréversible.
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
            disabled={deleting || !workItemId}
            onClick={() => void handleConfirm()}
          >
            {deleting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Suppression…
              </>
            ) : (
              "Supprimer"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
