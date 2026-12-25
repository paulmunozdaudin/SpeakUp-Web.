import { cn } from "@/utils/cn";

/**
 * Eloq brand mark: a lectern with its microphone, without background. The
 * picture is in app/brand.css, one for each theme.
 */
export function EloqMark({ size, className }: { size: number; className?: string }) {
  return <span aria-hidden className={cn("eloq-mark block shrink-0", className)} style={{ width: size, height: size }} />;
}
