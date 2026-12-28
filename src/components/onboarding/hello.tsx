"use client";

import Link from "next/link";
import { EloqMark } from "@/components/ui/eloq-mark";
import { useDict } from "@/lib/i18n";

/** The first screen of the app. */
export function Hello({ onStart }: { onStart: () => void }) {
  const o = useDict().onboarding;
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70vh] bg-[radial-gradient(ellipse_at_50%_35%,color-mix(in_srgb,var(--accent)_32%,transparent),transparent_65%)]"
        />
        <EloqMark size={150} />
        <h1 className="mt-9 text-[40px] font-bold leading-[1.05] tracking-tight">{o.tagline}</h1>
        <p className="mt-4 max-w-xs text-[17px] leading-snug text-muted">{o.welcomeSubtitle}</p>
      </div>
      <button
        type="button"
        onClick={onStart}
        className="flex h-14 w-full cursor-pointer items-center justify-center rounded-2xl bg-accent px-3 text-[16px] font-semibold text-white active:opacity-80"
      >
        {o.start}
      </button>
      <Link
        href={`/login?next=${encodeURIComponent("/premium?restore=1&start=1")}`}
        className="mt-4 block text-center text-[15px] font-medium text-muted"
      >
        {o.haveAccount}
      </Link>
    </div>
  );
}
