import { cn } from "@/utils/cn";

export function Logo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    // Plain <a>, not next/link — clicking the logo does a full page
    // reload (requested behavior), not a client-side route transition.
    <a
      href={href}
      className={cn("inline-flex items-center gap-2 font-semibold", className)}
    >
      <span aria-hidden className="eloq-tile h-9 w-9 shrink-0 rounded-xl border border-border" />
      <span className="text-lg tracking-tight">Eloq AI</span>
    </a>
  );
}
