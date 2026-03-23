import type { ExternalApiClient } from "./external-api-client";
import { mapExternalDataToInternalModel } from "./map-external-to-internal";

export type SyncRunStatus = "PENDING" | "SUCCESS" | "ERROR";

export interface SyncMonthlyProjectInput {
  projectId: string;
  organizationId: string;
  periodYYYYMM: string;
  /** Idempotence : même clé = même run logique (ex. reprise après timeout). */
  idempotencyKey: string;
  projectExternalId: string;
  codeToWorkItemId: Record<string, string>;
}

export interface SyncMonthlyProjectResult {
  status: SyncRunStatus;
  syncRunId: string;
  appliedPatches: number;
  errorMessage?: string;
}

/**
 * Orchestration sync mensuelle — à brancher sur Prisma dans une Server Action.
 * Ici : logique pure + hooks pour persistance (callbacks).
 */
export async function syncMonthlyProjectData(
  client: ExternalApiClient,
  input: SyncMonthlyProjectInput,
  persistence: {
    beginRun: (i: SyncMonthlyProjectInput) => Promise<{ syncRunId: string; alreadyDone: boolean }>;
    completeSuccess: (syncRunId: string, patches: unknown[]) => Promise<void>;
    completeError: (syncRunId: string, message: string) => Promise<void>;
  },
): Promise<SyncMonthlyProjectResult> {
  const { syncRunId, alreadyDone } = await persistence.beginRun(input);
  if (alreadyDone) {
    return { status: "SUCCESS", syncRunId, appliedPatches: 0 };
  }

  try {
    const payload = await client.fetchMonthlyProjectActuals({
      projectExternalId: input.projectExternalId,
      period: input.periodYYYYMM,
    });
    const patches = mapExternalDataToInternalModel({
      lines: payload.lines,
      codeToWorkItemId: input.codeToWorkItemId,
    });
    await persistence.completeSuccess(syncRunId, patches);
    return { status: "SUCCESS", syncRunId, appliedPatches: patches.length };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Erreur inconnue";
    await persistence.completeError(syncRunId, message);
    return { status: "ERROR", syncRunId, appliedPatches: 0, errorMessage: message };
  }
}
