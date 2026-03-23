"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LogoutButtonProps = {
  /** Barre latérale : pleine largeur. En-tête : bouton compact à côté du profil. */
  layout?: "sidebar" | "header";
  className?: string;
};

export function LogoutButton({ layout = "sidebar", className }: LogoutButtonProps) {
  const router = useRouter();
  const isHeader = layout === "header";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant={isHeader ? "outline" : "secondary"}
      size="sm"
      className={cn(
        isHeader
          ? "h-8 shrink-0 gap-1.5 border-slate-200 px-2.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 sm:h-9 sm:gap-2 sm:px-3 sm:text-sm"
          : "h-8 w-full border-slate-200 bg-white text-xs text-slate-700 shadow-sm",
        className,
      )}
      onClick={() => void logout()}
    >
      <LogOut className={cn(isHeader ? "size-3.5 sm:size-4" : "size-3.5")} aria-hidden />
      Se déconnecter
    </Button>
  );
}
