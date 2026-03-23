import {
  BILLING_INFO_ACOMPTE_PCT_CODE,
  BILLING_INFO_APRES_ACOMPTE_CODE,
  BILLING_INFO_WORK_ITEM_CODE,
  isBillingInfoWorkItemDb,
} from "@/lib/projects/billing-info-line";
import { prisma } from "@/lib/db/prisma";

export class DeleteBillingNotFoundError extends Error {
  constructor() {
    super("DELETE_BILLING_NOT_FOUND");
    this.name = "DeleteBillingNotFoundError";
  }
}

export class DeleteBillingNotAllowedError extends Error {
  constructor() {
    super("DELETE_BILLING_NOT_ALLOWED");
    this.name = "DeleteBillingNotAllowedError";
  }
}

/**
 * Supprime une ligne info facturation : si paire « acompte » + « après acompte », les deux ;
 * sinon une seule ligne `__BILLING_INFO__` héritée.
 */
export async function deleteBillingInfoLines(projectId: string, workItemId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const wi = await tx.workItem.findFirst({
      where: { id: workItemId, projectId },
      select: { id: true, parentId: true, code: true, kind: true },
    });
    if (!wi) {
      throw new DeleteBillingNotFoundError();
    }
    if (!isBillingInfoWorkItemDb(wi)) {
      throw new DeleteBillingNotAllowedError();
    }

    const ids = new Set<string>([wi.id]);

    if (wi.code === BILLING_INFO_ACOMPTE_PCT_CODE || wi.code === BILLING_INFO_APRES_ACOMPTE_CODE) {
      if (!wi.parentId) {
        throw new DeleteBillingNotAllowedError();
      }
      const siblings = await tx.workItem.findMany({
        where: { parentId: wi.parentId },
        orderBy: { sortOrder: "asc" },
        select: { id: true, code: true },
      });
      const idx = siblings.findIndex((s) => s.id === wi.id);
      if (wi.code === BILLING_INFO_ACOMPTE_PCT_CODE) {
        const next = siblings[idx + 1];
        if (next?.code === BILLING_INFO_APRES_ACOMPTE_CODE) ids.add(next.id);
      } else {
        const prev = siblings[idx - 1];
        if (prev?.code === BILLING_INFO_ACOMPTE_PCT_CODE) ids.add(prev.id);
      }
    } else if (wi.code === BILLING_INFO_WORK_ITEM_CODE || wi.kind === "BILLING_INFO") {
      /* une seule ligne */
    } else {
      throw new DeleteBillingNotAllowedError();
    }

    await tx.workItem.deleteMany({ where: { id: { in: [...ids] }, projectId } });
  });
}
