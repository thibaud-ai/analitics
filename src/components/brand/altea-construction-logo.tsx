import { cn } from "@/lib/utils";

/** Logo ALTEA | CONSTRUCTION — lisible sur petits écrans et barre latérale étroite (wrap + min-w-0). */
export function AlteaConstructionLogo({
  className,
  compact,
}: {
  className?: string;
  /** Variante barre latérale : colonne sur md–lg ; ligne sur xl+ (sidebar plus large) pour éviter le flou des micro-textes. */
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div
        className={cn(
          "flex min-w-0 max-w-full flex-col items-center justify-center gap-0.5 px-0.5 text-center text-black antialiased",
          /* Grands écrans : lockup horizontal net, tailles réduites pour la barre latérale. */
          "xl:flex-row xl:items-center xl:justify-center xl:gap-1.5 xl:text-left",
          className,
        )}
      >
        <span className="shrink-0 font-serif text-base font-bold leading-none tracking-tight sm:text-lg xl:text-xl">
          ALTEA
        </span>
        <div className="h-px w-12 shrink-0 bg-black sm:w-14 xl:hidden" aria-hidden />
        <div className="hidden h-6 w-px shrink-0 bg-black xl:block xl:h-7 2xl:h-8" aria-hidden />
        <span
          className={cn(
            "max-w-[10rem] font-sans text-[9px] font-medium uppercase leading-snug tracking-[0.14em] text-slate-600",
            "sm:text-[10px] sm:tracking-[0.15em]",
            "xl:max-w-none xl:text-[11px] xl:tracking-[0.16em] 2xl:text-xs",
          )}
        >
          CONSTRUCTION
        </span>
      </div>
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-wrap items-center justify-center gap-x-2 gap-y-1 text-black antialiased", className)}>
      <span className="shrink-0 font-serif text-lg font-bold leading-none tracking-tight sm:text-xl md:text-2xl md:leading-none">
        ALTEA
      </span>
      <div className="h-7 w-px shrink-0 self-stretch bg-black sm:h-8 md:h-9" aria-hidden />
      <span className="min-w-0 max-w-full font-serif text-[0.55rem] font-normal uppercase leading-snug tracking-[0.1em] sm:text-[0.6rem] sm:tracking-[0.14em] md:text-[0.65rem] md:tracking-[0.18em] lg:text-xs lg:tracking-[0.22em]">
        CONSTRUCTION
      </span>
    </div>
  );
}
