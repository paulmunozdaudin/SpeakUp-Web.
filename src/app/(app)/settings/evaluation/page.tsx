"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useDict, useLocale } from "@/lib/i18n";
import { EVALUATION_GUIDE } from "@/lib/evaluation-guide";
import { scoreColor } from "@/components/app/ring";

const H2 = "text-[13px] font-semibold uppercase tracking-[0.06em] text-muted";

/**
 * Settings → Help → "How Eloq scores you": the scale, what is measured,
 * what is judged, each challenge's rules, and why a score can be low — so
 * a 25 reads as fair rather than as a bug. Plain text and lines, like the
 * rest of the app.
 */
export default function EvaluationPage() {
  const d = useDict();
  const { locale } = useLocale();
  const g = EVALUATION_GUIDE[locale];

  return (
    <div className="mx-auto max-w-xl pb-10">
      <Link href="/settings" className="-ml-1 inline-flex items-center text-[13px] font-semibold text-muted">
        <ChevronLeft className="h-4.5 w-4.5" />
        {d.appUi.settings}
      </Link>
      <h1 className="mt-2 text-[32px] font-bold leading-[1.05] tracking-tight">{g.title}</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted">{g.intro}</p>

      <section className="mt-9">
        <h2 className={H2}>{g.scaleTitle}</h2>
        <ul className="mt-1 divide-y divide-border">
          {g.scale.map((band) => (
            <li key={band.range} className="flex gap-4 py-3.5">
              <span
                className="w-[64px] shrink-0 pt-0.5 text-[15px] font-bold tabular-nums"
                style={{ color: scoreColor(band.score) }}
              >
                {band.range}
              </span>
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold leading-tight">{band.label}</span>
                <span className="mt-1 block text-[14.5px] leading-snug text-muted">{band.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[14px] leading-snug text-muted">{g.scaleNote}</p>
      </section>

      <section className="mt-9">
        <h2 className={H2}>{g.measuredTitle}</h2>
        <p className="mt-2 text-[14.5px] leading-snug text-muted">{g.measuredIntro}</p>
        <dl className="mt-1 divide-y divide-border">
          {g.measured.map((item) => (
            <div key={item.name} className="py-3.5">
              <dt className="text-[16px] font-semibold leading-tight">{item.name}</dt>
              <dd className="mt-1 text-[14.5px] leading-snug text-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-9">
        <h2 className={H2}>{g.judgedTitle}</h2>
        <p className="mt-2 text-[14.5px] leading-snug text-muted">{g.judgedIntro}</p>
        <dl className="mt-1 divide-y divide-border">
          {g.judged.map((item) => (
            <div key={item.name} className="py-3.5">
              <dt className="text-[16px] font-semibold leading-tight">{item.name}</dt>
              <dd className="mt-1 text-[14.5px] leading-snug text-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-9">
        <h2 className={H2}>{g.challengesTitle}</h2>
        <dl className="mt-1 divide-y divide-border">
          {g.challenges.map((item) => (
            <div key={item.type} className="py-3.5">
              <dt className="text-[16px] font-semibold leading-tight">{d.challenges.types[item.type].name}</dt>
              <dd className="mt-1 text-[14.5px] leading-snug text-muted">{item.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-9">
        <h2 className={H2}>{g.lowTitle}</h2>
        <p className="mt-2 text-[14.5px] leading-snug text-muted">{g.lowIntro}</p>
        <div className="py-3.5">
          <p className="text-[16px] font-semibold leading-tight">1. {g.weakest.name}</p>
          <p className="mt-1 text-[14.5px] leading-snug text-muted">{g.weakest.text}</p>
        </div>
        <p className="pt-2 text-[16px] font-semibold leading-snug">2. {g.capsTitle}</p>
        <ul className="mt-1 divide-y divide-border">
          {g.caps.map((cap) => (
            <li key={cap.when} className="flex items-baseline justify-between gap-4 py-3">
              <span className="text-[14.5px] leading-snug">{cap.when}</span>
              <span
                className="shrink-0 text-[15px] font-bold tabular-nums"
                style={{ color: scoreColor(Number(cap.max)) }}
              >
                ≤ {cap.max}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-9">
        <h2 className={H2}>{g.tipsTitle}</h2>
        <ul className="mt-1 divide-y divide-border">
          {g.tips.map((tip) => (
            <li key={tip} className="py-3.5 text-[15px] leading-snug">
              {tip}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
