"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Settings, Users, X } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { PAYWALL_COPY, storeCopy } from "@/lib/paywall-copy";
import { EloqMark } from "@/components/ui/eloq-mark";
import { cn } from "@/utils/cn";
import { scoreLabelKey } from "@/utils/score";

const LOCALE_TAGS = { es: "es-ES", fr: "fr-FR", en: "en-US" } as const;

/**
 * "Start for free!": the yearly plan's free trial laid out as a timeline —
 * today you unlock everything, the day before it ends we remind you, and
 * the day it would turn paid — with "nothing is charged today" and the
 * renewal terms in full. Only shown when the App Store says this Apple ID
 * can still get the trial.
 */
export function TrialOffer({
  trialDays,
  priceString,
  busy,
  locked,
  onStart,
  onAllPlans,
  onAskParents,
  onRestore,
  onClose,
  score,
  context,
}: {
  /** What brought them here, in one line. */
  context?: string;
  /** The score of the practice just made, shown above the offer. */
  score?: number;
  trialDays: number;
  /** The yearly price after the trial, as the store formats it. */
  priceString: string;
  busy: boolean;
  /** First practice used, no Premium: no closing, Settings instead. */
  locked: boolean;
  onStart: () => void;
  onAllPlans: () => void;
  onAskParents: () => void;
  onRestore?: () => void;
  onClose: () => void;
}) {
  const d = useDict();
  const { locale } = useLocale();
  const t = storeCopy(PAYWALL_COPY[locale]).trial;
  const parents = storeCopy(PAYWALL_COPY[locale]).parents;
  // When the screen opened: the trial would start now.
  const [now] = useState(() => Date.now());
  const chargeDate = new Date(now + trialDays * 86_400_000).toLocaleDateString(LOCALE_TAGS[locale], {
    day: "numeric",
    month: "short",
  });

  const steps = [
    { label: t.today, text: t.todayText, done: true },
    ...(trialDays >= 2 ? [{ label: fill(t.remindDay, { d: trialDays }), text: t.remindText, done: false }] : []),
    { label: fill(t.chargeDay, { d: trialDays + 1, date: chargeDate }), text: t.chargeText, done: false, accent: true },
  ];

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

      <div className="text-center">
        <h1 className="text-[32px] font-extrabold uppercase leading-none tracking-tight">{t.title}</h1>
        <p className="mt-2 text-[17px] text-muted">{t.subtitle}</p>
        {score !== undefined && (
          <p className="mx-auto mt-4 w-fit rounded-full bg-[#facc15]/15 px-4 py-1.5 text-[14px] font-semibold text-[var(--xp)]">
            {fill(d.appUi.paywallScore, { score, label: d.scoreLabels[scoreLabelKey(score)] })}
          </p>
        )}
        {context && <p className="mx-auto mt-3 max-w-xs text-[14.5px] leading-snug text-muted">{context}</p>}
        <div className="mt-6 flex justify-center">
          <span className="flex h-[92px] w-[92px] items-center justify-center rounded-[26px] border border-white/10 bg-[#0f0a1f] shadow-[0_18px_50px_-14px_var(--accent)]">
            <EloqMark className="h-12 w-12" />
          </span>
        </div>
      </div>

      <section className="mt-7 rounded-3xl bg-surface p-5">
        <p className="text-[20px] font-bold tracking-tight">{fill(t.timelineTitle, { n: trialDays })}</p>
        <ol className="mt-4">
          {steps.map((step, index) => (
            <li key={step.label} className="relative flex gap-3.5 pb-5 last:pb-0">
              {index < steps.length - 1 && (
                <span className="absolute left-[11px] top-7 h-[calc(100%-1.25rem)] w-0.5 bg-foreground/15" aria-hidden />
              )}
              <span
                className={cn(
                  "mt-0.5 h-6 w-6 shrink-0 rounded-full border-[3px]",
                  step.done ? "border-accent bg-accent" : step.accent ? "border-accent" : "border-foreground/25",
                )}
              />
              <span>
                <span className={cn("block text-[14px]", step.accent ? "font-semibold text-accent" : "text-muted")}>
                  {step.label}
                </span>
                <span className="mt-0.5 block text-[16px] leading-snug">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-auto pt-6 text-center">
        <p className="text-[18px] font-bold">{fill(t.summary, { n: trialDays, price: priceString })}</p>
        <p className="mt-2 inline-flex items-center gap-2 text-[15px]">
          <CheckCircle2 className="h-5 w-5 text-accent" />
          {t.noChargeToday}
        </p>
        <p className="mt-3 text-[12px] leading-snug text-muted">{fill(t.legal, { n: trialDays, price: priceString })}</p>
        <p className="mt-2 flex justify-center gap-5 text-[12.5px] font-medium text-muted">
          <Link href="/terms" className="underline underline-offset-4">
            {d.appLegal.terms}
          </Link>
          <Link href="/privacy" className="underline underline-offset-4">
            {d.appLegal.privacy}
          </Link>
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={onStart}
          className="mt-4 flex h-[56px] w-full cursor-pointer items-center justify-center rounded-2xl bg-accent text-[17px] font-semibold text-white shadow-[0_18px_40px_-16px_var(--accent)] disabled:opacity-60"
        >
          {t.cta}
        </button>
        <button
          type="button"
          onClick={onAskParents}
          className="mt-3 inline-flex cursor-pointer items-center gap-2 text-[14.5px] font-semibold text-accent"
        >
          <Users className="h-4.5 w-4.5" />
          {parents.link}
        </button>
        <div className="mt-3 flex justify-center gap-5 text-[13px] font-medium text-muted">
          <button type="button" onClick={onAllPlans} className="cursor-pointer underline underline-offset-4">
            {t.allPlans}
          </button>
          {onRestore && (
            <button type="button" disabled={busy} onClick={onRestore} className="cursor-pointer underline underline-offset-4">
              {d.premium.restore}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
