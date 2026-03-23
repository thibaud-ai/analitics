"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { demoCellAuditSeed } from "@/data/demo-cell-audit-seed";
import { demoResidenceChevinFrame, demoResidenceChevinWorkItems } from "@/data/demo-residence-chevin";
import type { ProjectFinancialFrame, WorkItemDashboardNode } from "@/lib/domain/project-dashboard";
import { useAppRole } from "@/features/auth/app-role-context";
import { RoleSwitcher } from "@/features/auth/role-switcher";
import { NewProjectDialog } from "./new-project-dialog";
import { ProjectDashboard } from "./project-dashboard";

const LS_KEY = "buildtracker:lastProjectId";

function ProjectLoadingOverlay({ label }: { label: string }) {
  return (
    <div
      className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-[#F9FAFB]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2 className="size-10 animate-spin text-blue-600" strokeWidth={2} aria-hidden />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

export function ProjectApp() {
  const { canCreateProjects } = useAppRole();
  const [mode, setMode] = useState<"loading" | "db" | "demo">("loading");
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dash, setDash] = useState<{
    frame: ProjectFinancialFrame;
    workItems: WorkItemDashboardNode[];
  } | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [demoLoadError, setDemoLoadError] = useState<string | null>(null);

  const loadProjects = useCallback(async (preferredId?: string | null) => {
    const r = await fetch("/api/projects");
    if (!r.ok) {
      let detail: string | null = null;
      try {
        const body = (await r.json()) as { error?: string; detail?: string; hint?: string };
        const parts = [body?.error, body?.detail, body?.hint].filter(
          (x): x is string => typeof x === "string" && x.length > 0,
        );
        if (parts.length > 0) detail = parts.join(" ");
      } catch {
        /* ignore */
      }
      setDemoLoadError(detail);
      setMode("demo");
      return;
    }
    setDemoLoadError(null);
    const data = (await r.json()) as { projects: { id: string; name: string }[] };
    setProjects(data.projects);
    setMode("db");
    if (data.projects.length === 0) {
      setSelectedId(null);
      setDash(null);
      return;
    }
    let last: string | null = preferredId ?? null;
    if (last == null && typeof localStorage !== "undefined") {
      try {
        last = localStorage.getItem(LS_KEY);
      } catch {
        last = null;
      }
    }
    const pick = data.projects.find((p) => p.id === last)?.id ?? data.projects[0].id;
    setSelectedId(pick);
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (mode !== "db" || !selectedId) return;
    let cancelled = false;
    setDashLoading(true);
    setDash(null);
    void fetch(`/api/projects/${selectedId}/dashboard`)
      .then((r) => r.json())
      .then((data: { frame?: ProjectFinancialFrame; workItems?: WorkItemDashboardNode[] }) => {
        if (cancelled) return;
        if (data?.frame && data?.workItems) {
          setDash({
            frame: data.frame,
            workItems: data.workItems,
          });
          try {
            localStorage.setItem(LS_KEY, selectedId);
          } catch {
            /* ignore */
          }
        }
      })
      .finally(() => {
        if (!cancelled) setDashLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, selectedId]);

  const onCreated = useCallback(
    async (id: string) => {
      try {
        localStorage.setItem(LS_KEY, id);
      } catch {
        /* ignore */
      }
      await loadProjects(id);
    },
    [loadProjects],
  );

  const refreshDashboard = useCallback(async () => {
    if (!selectedId) return;
    try {
      const r = await fetch(`/api/projects/${selectedId}/dashboard`);
      if (!r.ok) return;
      const data = (await r.json()) as {
        frame?: ProjectFinancialFrame;
        workItems?: WorkItemDashboardNode[];
      };
      if (data?.frame && data?.workItems) {
        setDash({
          frame: data.frame,
          workItems: data.workItems,
        });
      }
    } catch {
      /* ignore */
    }
  }, [selectedId]);

  const refreshProjectsList = useCallback(async () => {
    try {
      const r = await fetch("/api/projects");
      if (!r.ok) return;
      const data = (await r.json()) as { projects: { id: string; name: string }[] };
      setProjects(data.projects);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshAfterProjectSettings = useCallback(async () => {
    await refreshDashboard();
    await refreshProjectsList();
  }, [refreshDashboard, refreshProjectsList]);

  const onProjectDeleted = useCallback(async () => {
    await loadProjects();
  }, [loadProjects]);

  if (mode === "loading") {
    return <ProjectLoadingOverlay label="Chargement…" />;
  }

  if (mode === "demo") {
    const demoBanner =
      demoLoadError != null
        ? `${demoLoadError} Données fictives affichées. Corrigez la configuration puis rechargez la page (redémarrez npm run dev après modification de .env.local).`
        : "Mode démo : impossible de joindre la base. Ajoutez SUPABASE_DB_PASSWORD (mot de passe PostgreSQL Supabase) et NEXT_PUBLIC_SUPABASE_URL dans .env.local — ou DATABASE_URL — puis redémarrez npm run dev.";
    return (
      <ProjectDashboard
        frame={demoResidenceChevinFrame}
        workItems={demoResidenceChevinWorkItems}
        auditProjectKey="demo-residence-chevin"
        auditSeed={demoCellAuditSeed}
        demoBanner={demoBanner}
      />
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 bg-[#F9FAFB] px-4 py-8">
        <p className="max-w-md text-center text-slate-600">
          Aucun chantier pour l’instant. Créez-en un avec le nom du contrat, le client, la date de début, l’horizon en mois et le cadrage
          financier (marché, facturation, acompte).
        </p>
        <div className="w-full max-w-sm">
          <RoleSwitcher />
        </div>
        {canCreateProjects ? (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-blue-700"
          >
            <Plus className="size-4" />
            Nouveau chantier
          </button>
        ) : (
          <p className="max-w-md text-center text-sm text-slate-500">
            Seul un super administrateur peut créer un chantier. Changez de rôle ci-dessus si vous testez les habilitations.
          </p>
        )}
        <NewProjectDialog open={newOpen} onOpenChange={setNewOpen} onCreated={onCreated} />
      </div>
    );
  }

  if (dashLoading || !dash) {
    return <ProjectLoadingOverlay label="Chargement du chantier…" />;
  }

  return (
    <>
      <ProjectDashboard
        frame={dash.frame}
        workItems={dash.workItems}
        auditProjectKey={selectedId!}
        auditSeed={{}}
        persistProjectId={selectedId}
        onPersistSuccess={refreshDashboard}
        onProjectSettingsSaved={refreshAfterProjectSettings}
        onProjectDeleted={onProjectDeleted}
        projectsNav={{
          projects,
          selectedId,
          onSelect: setSelectedId,
          onNewProject: () => setNewOpen(true),
        }}
      />
      <NewProjectDialog open={newOpen} onOpenChange={setNewOpen} onCreated={onCreated} />
    </>
  );
}
