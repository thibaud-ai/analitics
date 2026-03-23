import type { ReactNode } from "react";
import Link from "next/link";
import { AlteaConstructionLogo } from "@/components/brand/altea-construction-logo";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center overflow-y-auto bg-[#F9FAFB] px-4 py-10">
      <div className="mb-8 w-full px-4">
        <Link href="/login" className="flex min-w-0 justify-center select-none">
          <AlteaConstructionLogo />
        </Link>
      </div>
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-center text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-2 text-center text-sm text-slate-500">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
