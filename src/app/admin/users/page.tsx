"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, User } from "lucide-react";
import { APP_ROLE_LABELS, type AppRole } from "@/lib/auth/app-role";
import { useAppRole } from "@/features/auth/app-role-context";
import { useRouter } from "next/navigation";
import { InviteUserForm } from "./invite-user-form";
import { cn } from "@/lib/utils";

type UserRow = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  imageUrl: string | null;
  appRole: AppRole;
  createdAt: string;
  passwordSet: boolean;
};

export default function AdminUsersPage() {
  const router = useRouter();
  const { canCreateProjects, ready } = useAppRole();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/users");
      const data = (await r.json()) as { users?: UserRow[]; error?: string };
      if (!r.ok) {
        setError(typeof data.error === "string" ? data.error : "Accès refusé ou erreur serveur.");
        setUsers([]);
        return;
      }
      setUsers(data.users ?? []);
    } catch {
      setError("Impossible de charger la liste.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (ready && !canCreateProjects) {
      router.replace("/");
    }
  }, [ready, canCreateProjects, router]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-3 bg-[#F9FAFB]">
        <Loader2 className="size-8 animate-spin text-blue-600" aria-hidden />
        <p className="text-sm text-slate-600">Chargement…</p>
      </div>
    );
  }

  if (!canCreateProjects) {
    return null;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-[#F9FAFB]">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50"
              title="Retour aux chantiers"
            >
              <ArrowLeft className="size-4" aria-hidden />
            </Link>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">Utilisateurs</h1>
              <p className="text-xs text-slate-500">Invitations par email (Resend) et rôles d’accès</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-6 sm:px-6">
        <InviteUserForm onSuccess={() => void load()} />

        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Comptes</h2>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="size-5 animate-spin text-slate-400" aria-hidden />
              Chargement…
            </div>
          ) : error ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>
          ) : users.length === 0 ? (
            <p className="text-sm text-slate-600">Aucun utilisateur.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3">Utilisateur</th>
                    <th className="hidden px-2 py-3 sm:table-cell">Email</th>
                    <th className="px-4 py-3">Rôle</th>
                    <th className="px-4 py-3">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const display =
                      u.firstName || u.lastName
                        ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()
                        : u.name?.trim() || "—";
                    return (
                      <tr key={u.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {u.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={u.imageUrl}
                                alt=""
                                className="size-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                                width={32}
                                height={32}
                              />
                            ) : (
                              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                                <User className="size-4" aria-hidden />
                              </div>
                            )}
                            <span className="font-medium text-slate-900">{display}</span>
                          </div>
                        </td>
                        <td className="hidden max-w-[14rem] truncate px-2 py-3 text-slate-600 sm:table-cell">{u.email}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-md px-2 py-0.5 text-xs font-medium",
                              u.appRole === "super_admin" && "bg-violet-100 text-violet-800",
                              u.appRole === "charge_affaires" && "bg-blue-100 text-blue-800",
                              u.appRole === "comptable" && "bg-emerald-100 text-emerald-800",
                            )}
                          >
                            {APP_ROLE_LABELS[u.appRole]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {u.passwordSet ? (
                            <span className="text-xs font-medium text-slate-700">Compte actif</span>
                          ) : (
                            <span className="text-xs font-medium text-amber-800">Invitation en attente</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
