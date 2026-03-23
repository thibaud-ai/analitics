"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { APP_ROLE_LABELS, type AppRole } from "@/lib/auth/app-role";
import { useAppRole } from "@/features/auth/app-role-context";
import { RoleSwitcher } from "@/features/auth/role-switcher";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MeUser = {
  id: string;
  email: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  imageUrl: string | null;
  appRole: AppRole;
};

function initials(firstName: string | null, lastName: string | null, name: string | null, email: string): string {
  const f = (firstName ?? "").trim();
  const l = (lastName ?? "").trim();
  if (f || l) return `${f[0] ?? ""}${l[0] ?? ""}`.toUpperCase() || "?";
  const n = (name ?? "").trim();
  if (n.length >= 2) return `${n[0]}${n[n.length - 1]}`.toUpperCase();
  return (email[0] ?? "?").toUpperCase();
}

export function SidebarUserFooter({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();
  const { label: roleLabel } = useAppRole();
  const [user, setUser] = useState<MeUser | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/auth/me");
      const data = (await r.json()) as { user?: MeUser | null };
      if (data?.user) setUser(data.user);
      else setUser(null);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const displayName =
    user?.firstName || user?.lastName
      ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
      : user?.name?.trim() || user?.email || "Utilisateur";

  const init = user ? initials(user.firstName, user.lastName, user.name, user.email) : "…";

  if (!user) {
    return (
      <div className={cn("border-t border-slate-100 p-2", collapsed && "md:px-1")}>
        <p className="text-center text-[10px] text-slate-400">Session…</p>
      </div>
    );
  }

  const isDemo = user.id === "demo";

  return (
    <div className={cn("border-t border-slate-100", collapsed ? "p-1.5 md:px-1" : "p-2")}>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30",
              collapsed && "md:justify-center md:px-0.5 md:py-1.5",
            )}
          >
            {user.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL utilisateur
              <img
                src={user.imageUrl}
                alt=""
                className="size-9 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                width={36}
                height={36}
              />
            ) : (
              <div
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 ring-1 ring-slate-200"
                aria-hidden
              >
                {init}
              </div>
            )}
            <div className={cn("min-w-0 flex-1", collapsed && "md:sr-only")}>
              <p className="truncate text-sm font-medium text-slate-900">{displayName}</p>
              <p className="truncate text-[11px] text-slate-500">{isDemo ? roleLabel : APP_ROLE_LABELS[user.appRole]}</p>
            </div>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" side="right" className="w-64 p-2">
          <p className="border-b border-slate-100 px-1 pb-2 text-xs text-slate-500">{user.email}</p>
          {isDemo ? (
            <div className="mt-2">
              <RoleSwitcher collapsed className="border-0 bg-transparent p-0 shadow-none" />
            </div>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-2 w-full gap-2 border-slate-200"
            onClick={() => void logout()}
          >
            <LogOut className="size-3.5" aria-hidden />
            Se déconnecter
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  );
}
