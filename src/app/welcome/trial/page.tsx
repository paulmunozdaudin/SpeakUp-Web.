"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, CreditCard, LockOpen } from "lucide-react";
import { AppOnly } from "@/components/web/app-only";
import { useTheme } from "@/components/theme/theme-provider";
import { useScreen } from "@/hooks/use-screen";
import { fill } from "@/lib/challenges";
import { useDict, useLocale } from "@/lib/i18n";
import { PAYWALL_COPY, trialText } from "@/lib/paywall-copy";
import { lastStoreProducts, loadStoreProducts, type StoreProduct } from "@/lib/purchases";

const NEXT = "/premium?from=onboarding";
/** A store slower than this: on to the Premium screen, which can retry. */
const PATIENCE = 5000;

export default function TrialPage() {
  return (
    <AppOnly>
      <TrialSteps />
    </AppOnly>
  );
}

/**
 * Between the first questions and the Premium screen: what happens each day
 * of the yearly plan's free trial. The days and the price are the store's;
 * without a free trial there is nothing to explain and it is skipped.
 */
function TrialSteps() {
  const d = useDict();
  const { locale } = useLocale();
  const { resolvedTheme } = useTheme();
  const router = useRouter();
  const t = PAYWALL_COPY[locale].trialSteps;
  const [yearly, setYearly] = useState<StoreProduct | undefined>(() => lastStoreProducts()?.yearly);
  const days = yearly?.trialDays;

  useEffect(() => {
    let done = false;
    const skip = () => {
      if (done) return;
      done = true;
      router.replace(NEXT);
    };
    const timer = window.setTimeout(skip, PATIENCE);
    loadStoreProducts().then((products) => {
      window.clearTimeout(timer);
      if (done) return;
      if (products?.yearly?.trialDays) setYearly(products.yearly);
      else skip();
    });
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [router]);

  // The picture of the next screen, ready by the time they get there.
  useEffect(() => {
    new Image().src = `/paywall/challenge-${locale}-${resolvedTheme}.webp`;
  }, [locale, resolvedTheme]);

  useScreen(days ? "trial_info" : null);

  const steps =
    yearly && days
      ? [
          { Icon: LockOpen, when: t.today, text: t.todayText },
          // The notice goes out the day before the end (lib/reminders), so a
          // one-day trial has none.
          ...(days > 1 ? [{ Icon: Bell, when: fill(t.day, { n: days }), text: t.noticeText }] : []),
          {
            Icon: CreditCard,
            when: fill(t.day, { n: days + 1 }),
            text: fill(trialText(t.startText, days), {
              plan: d.premium.plans.yearly.toLocaleLowerCase(locale),
              price: yearly.priceString,
            }),
          },
        ]
      : [];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-[calc(env(safe-area-inset-top)+4px)]">
      <div className="flex h-11 items-center">
        <Link
          href="/welcome?back=1"
          aria-label={d.appLegal.back}
          className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-foreground"
        >
          <ArrowLeft className="h-6 w-6" />
        </Link>
      </div>
      {steps.length > 0 && (
        <>
          <h1 className="mt-4 text-balance text-[32px] font-bold leading-[1.12] tracking-[-0.03em]">{t.title}</h1>
          <ol className="flex flex-1 flex-col justify-center py-6">
            {steps.map(({ Icon, when, text }, i) => (
              <li key={when} className="relative flex gap-4 pb-9 last:pb-0">
                {i < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[23px] top-12 w-0.5 bg-accent/25" />}
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Icon className="h-5.5 w-5.5" />
                </span>
                <div className="pt-0.5">
                  <h2 className="text-[18px] font-semibold leading-6">{when}</h2>
                  <p className="mt-0.5 text-[16px] leading-[22px] text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href={NEXT}
            className="flex h-[54px] w-full shrink-0 items-center justify-center rounded-2xl bg-accent text-[17px] font-semibold text-white"
          >
            {d.premium.continue}
          </Link>
        </>
      )}
    </main>
  );
}
