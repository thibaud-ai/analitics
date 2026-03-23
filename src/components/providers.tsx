"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import { AppRoleProvider } from "@/features/auth/app-role-context";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={200}>
      <AppRoleProvider>{children}</AppRoleProvider>
    </TooltipProvider>
  );
}
