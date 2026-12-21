"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, Check, ChevronRight, Settings, Users, X } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { PAYWALL_COPY, storeCopy } from "@/lib/paywall-copy";

/**
 * "Before you go": shown when someone closes the free-trial screen. The
 * yearly plan isn't for everyone, so it offers the other ways to start —
 * the weekly plan with its own button, sending it to their parents, or a
 * reminder tomorrow — instead of letting them leave empty-handed. Always
 * shown in the paywall's order: without a weekly price from the store the
 * weekly plan waits (or isn't shown) and the other two ways stay.
 */
export function ExitOffer({
  weeklyPriceString,
  weeklyLoading,
  busy,
  locked,
  onBuyWeekly,
  onAskParents,
  onRemind,
  onAllPlans,
  onClose,
}: {
  /** The weekly plan's price as the store formats it; null while it isn't
   *  known (no price is ever made up: the plan waits or isn't shown). */
  weeklyPriceString: string | null;
  /** The store is still being asked for the weekly price. */
  weeklyLoading: boolean;
  busy: boolean;
  /** First practice used, no Premium: nothing to go back to, Settings instead. */
  locked: boolean;
  onBuyWeekly: () => void;
  onAskParents: () => void;
  /** Schedules tomorrow's reminder; resolves to whether it was set. */
  onRemind: () => Promise<boolean>;
  onAllPlans: () => void;
  onClose: () => void;
}) {
  const d = useDict();
  const { locale } = useLocale();
  const copy = storeCopy(PAYWALL_COPY[locale]);
  const t = copy.exit;
  const [reminded, setReminded] = useState(false);

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-md flex-col">
      <div className="flex justify-end">
        {locked ? (
          <Link
            href="/settings"
            aria-label={d.appUi.settings}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted"
          >
            <Settings className="h-5 w-5" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label={d.premium.close}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface text-muted"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <p className="mt-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-accent">{t.eyebrow}</p>
      <h1 className="mt-1.5 text-[34px] font-bold leading-none tracking-tight">{t.title}</h1>
      <p className="mt-3 text-[16px] leading-snug text-muted">{t.subtitle}</p>

      {weeklyPriceString ? (
        <section className="mt-7 rounded-3xl bg-surface p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[19px] font-bold tracking-tight">{t.weeklyTitle}</p>
            <p className="text-[19px] font-bold tabular-nums">
              {weeklyPriceString}
              <span className="text-[13px] font-medium text-muted"> {t.perWeekShort}</span>
            </p>
          </div>
          <p className="mt-2 text-[14.5px] leading-snug text-muted">{t.weeklyText}</p>
          <button
            type="button"
            disabled={busy}
            onClick={onBuyWeekly}
            className="mt-4 flex h-[52px] w-full cursor-pointer items-center justify-center rounded-2xl bg-accent px-4 text-[16px] font-semibold text-white active:opacity-80 disabled:opacity-60"
          >
            {fill(t.weeklyCta, { price: weeklyPriceString })}
          </button>
          <p className="mt-2.5 text-center text-[11.5px] leading-snug text-muted">
            {fill(d.premium.renews, { price: weeklyPriceString, per: d.premium.per.weekly })}{" "}
            <Link href="/terms" className="underline underline-offset-2">
              {d.appLegal.terms}
            </Link>{" "}
            ·{" "}
            <Link href="/privacy" className="underline underline-offset-2">
              {d.appLegal.privacy}
            </Link>
          </p>
        </section>
      ) : (
        weeklyLoading && (
          <section className="mt-7 rounded-3xl bg-surface p-5">
            <p className="text-[19px] font-bold tracking-tight">{t.weeklyTitle}</p>
            <p className="mt-2 text-[14.5px] leading-snug text-muted">{d.premium.loadingStore}</p>
          </section>
        )
      )}

      <div className="mt-4 divide-y divide-border">
        <button type="button" onClick={onAskParents} className="flex w-full cursor-pointer items-center gap-3.5 py-4 text-left active:opacity-60">
          <Users className="h-5 w-5 shrink-0 text-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold leading-tight">{t.parentsTitle}</span>
            <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{t.parentsText}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted/60" />
        </button>
        <button
          type="button"
          disabled={reminded}
          onClick={async () => setReminded(await onRemind())}
          className="flex w-full cursor-pointer items-center gap-3.5 py-4 text-left active:opacity-60 disabled:cursor-default"
        >
          {reminded ? (
            <Check className="h-5 w-5 shrink-0 text-success" />
          ) : (
            <Bell className="h-5 w-5 shrink-0 text-muted" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold leading-tight">{reminded ? t.reminded : t.remindTitle}</span>
            <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{t.remindText}</span>
          </span>
          {!reminded && <ChevronRight className="h-5 w-5 shrink-0 text-muted/60" />}
        </button>
      </div>

      <button
        type="button"
        onClick={onAllPlans}
        className="mx-auto mt-auto cursor-pointer pt-6 text-[13.5px] font-medium text-muted underline underline-offset-4"
      >
        {copy.trial.allPlans}
      </button>
    </div>
  );
}
