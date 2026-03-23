import type { LucideProps } from "lucide-react";

/** Grue de chantier — style Lucide (24×24, trait 2). */
export function Crane({ className, ...props }: LucideProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      {...props}
    >
      {/* Mât */}
      <line x1="8" y1="22" x2="8" y2="5" />
      {/* Base */}
      <path d="M4 22h8" />
      {/* Flèche */}
      <path d="M8 6 L21 2" />
      <line x1="19" y1="3" x2="19" y2="9" />
      {/* Contrepoids / crochet */}
      <path d="M15 22v-6" />
    </svg>
  );
}
