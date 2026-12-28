"use client";

import { Children, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { useScreen } from "@/hooks/use-screen";
import { useUser } from "@/hooks/use-user";
import { useAndroidBack } from "@/hooks/use-android-back";
import { logEvent } from "@/lib/analytics";
import { fill } from "@/lib/challenges";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticSuccess, hapticTap, isAndroidApp } from "@/lib/native";
import { PAYWALL_COPY, storeCopy, trialText } from "@/lib/paywall-copy";
import { DEFAULT_PLAN, formatPrice, PLAN_IDS, planSaving, pricePerWeek, type PlanId } from "@/lib/plans";
import { lastStoreProducts, loadStoreProducts, offersTrial, purchasePlan, restorePurchases, type StoreProduct } from "@/lib/purchases";
import { openCurtain } from "@/lib/purple-curtain";
import { scheduleTrialReminder } from "@/lib/reminders";
import { textZoom } from "@/lib/text-zoom";
import { signOut } from "@/services/auth.service";
import { cn } from "@/utils/cn";

type Products = Partial<Record<PlanId, StoreProduct>>;

/** The plan last marked since the app was opened: coming back from the terms
 *  or the privacy page, the screen is as it was. */
let lastWanted: PlanId = DEFAULT_PLAN;

/* This screen has to fit whole, so its text cancels the phone's letter size
   (--zoom, below) and keeps the size of the design: enlarged, the headline
   took three lines and the picture disappeared. The other screens scroll and
   keep it. */

/** In the address of this screen when there is no screen of the app to go
 *  back to. */
const NOTHING_BEHIND = "start";

/** Whether "back" leads to a screen of the app the person was on. */
function hasScreenBehind(): boolean {
  const query = new URLSearchParams(window.location.search);
  if (query.get("from") === "onboarding" || query.has(NOTHING_BEHIND)) return false;
  // Older iPhones don't say: then, whether anything was ever opened before.
  const { navigation } = window as { navigation?: { canGoBack?: boolean } };
  return navigation?.canGoBack ?? window.history.length > 1;
}

/** The picture takes the room left above the headline; with less than this
 *  (small phones) there is none. */
const HERO_MIN_HEIGHT = 170;

/** The headline takes the largest of these that keeps it in two lines. */
const HEADLINE_SIZES = [32, 30, 28];
const HEADLINE_LINE = 1.12;

/** The same for the plans' titles, all of one size and in one line. */
const TITLE_SIZES = [16, 15, 14];

/** Runs a measure now and again when the text may fit differently: the font
 *  arrives (it can start loading after this) or the room for it changes. */
function measureText(texts: Element[], measure: () => void): () => void {
  measure();
  // On the next frame: changing sizes inside the notice itself is reported
  // by the browser as an error.
  const observer = new ResizeObserver(() => requestAnimationFrame(measure));
  texts.forEach((text) => observer.observe(text));
  document.fonts?.addEventListener("loadingdone", measure);
  return () => {
    observer.disconnect();
    document.fonts?.removeEventListener("loadingdone", measure);
  };
}

/** A row of links with a dot between each two. */
function DotRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-center">
      {Children.toArray(children).map((child, index) => (
        <span key={index} className="flex items-center">
          {index > 0 && <span aria-hidden>·</span>}
          {child}
        </span>
      ))}
    </div>
  );
}

/**
 * The Premium screen of the apps, the only paywall: Eloq in use, one
 * headline, the plans the store offers and one button, all on screen without
 * scrolling. Without Premium it can't be closed. Opened from inside the app,
 * it can be left the way it was entered; from the first questions or as the
 * app opens, whoever can still try it free can go back to the screens about
 * the trial (/trial).
 *
 * Every number comes from the store (price, currency, free days) or is
 * worked out from it (price per week, saving), so a change there shows here
 * by itself. Changing plan moves nothing: the texts that depend on the plan
 * are laid on top of each other, and the tallest one sets the room.
 */
export function AppPaywall() {
  const d = useDict();
  const m = d.premium;
  const { locale } = useLocale();
  const p = storeCopy(PAYWALL_COPY[locale]);
  const c = p.app;
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { user } = useUser();

  // undefined: still asking the store; null: it has no prices.
  const [store, setStore] = useState<Products | null | undefined>(() => lastStoreProducts() ?? undefined);
  const [wanted, setWanted] = useState<PlanId>(lastWanted);
  useEffect(() => {
    lastWanted = wanted;
  }, [wanted]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; signIn?: boolean } | null>(null);
  // Read once: this screen only exists in the browser (AppOnly).
  const [zoom] = useState(textZoom);

  useScreen("paywall_plans");

  // From the first questions it comes up from behind the purple, once the
  // prices are there (or after a moment, if the store takes long).
  const asking = store === undefined;
  useEffect(() => {
    const timer = window.setTimeout(openCurtain, asking ? 1200 : 120);
    return () => window.clearTimeout(timer);
  }, [asking]);

  // Asks the store for the plans; "Try again" asks once more. A store that
  // never answers counts as "no prices" after a while, so there is always
  // a way to retry (an answer that comes later is still used).
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const giveUp = window.setTimeout(() => setStore((current) => (current === undefined ? null : current)), 12_000);
    loadStoreProducts().then((products) => {
      if (!cancelled) setStore((current) => products ?? current ?? null);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(giveUp);
    };
  }, [attempt]);

  function retryStore() {
    setMessage(null);
    setStore(undefined);
    setAttempt((n) => n + 1);
  }

  // No prices, and the connection comes back or the person returns to the
  // app: asked again without having to tap.
  useEffect(() => {
    if (store !== null) return;
    const again = () => {
      if (document.visibilityState !== "visible") return;
      setStore(undefined);
      setAttempt((n) => n + 1);
    };
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, [store]);

  // Whether they were somewhere in the app before this screen: then "back",
  // the arrow's and Android's, is the usual one. Not so for whoever comes from
  // the first questions or opens the app here: only they go back to the
  // screens about the free trial, once the store has said there is one, and
  // never to the questions.
  // Looked at once the address and the history are this screen's (after the
  // first draw); until then, neither.
  const [inside, setInside] = useState<boolean>();
  useEffect(() => {
    const timer = window.setTimeout(() => setInside(hasScreenBehind()));
    return () => window.clearTimeout(timer);
  }, []);
  const toTrial = inside === false && offersTrial(store);
  // Said in the address, so it is still known coming back here.
  useEffect(() => {
    if (inside !== false) return;
    const query = new URLSearchParams(window.location.search);
    if (query.has(NOTHING_BEHIND)) return;
    query.set(NOTHING_BEHIND, "1");
    window.history.replaceState(null, "", `?${query}`);
  }, [inside]);
  function goBack() {
    if (inside) return router.back();
    if (!toTrial) return;
    const query = new URLSearchParams(window.location.search);
    query.delete("restore");
    query.set("screen", "2");
    router.replace(`/trial?${query}`);
  }
  useAndroidBack(goBack, inside === false);

  const prices: Products = store ?? {};
  const offered = PLAN_IDS.filter((plan) => prices[plan]);
  // The store may stop offering a plan: then, the first of the rest.
  const selected = prices[wanted] ? wanted : offered[0];
  const chosen = selected && prices[selected];

  async function handleContinue() {
    if (!selected || !chosen) return;
    const plan = selected;
    const trial = chosen.trialDays;
    setMessage(null);
    setBusy(true);
    logEvent("begin_checkout", { plan });
    const { outcome, reason } = await purchasePlan(plan, trial);
    if (outcome === "purchased") {
      void hapticSuccess();
      logEvent(trial ? "trial_start" : "subscription_start", { plan });
      if (trial) void scheduleTrialReminder(trial, { title: p.trial.reminderTitle, body: p.trial.reminderBody });
      // Paid without an account (a new person, straight from the first
      // questions): next, the account, so Premium follows them to any
      // phone. The purchase itself already belongs to their Apple ID /
      // Google account, so "Restore" keeps working too.
      if (!user) {
        router.push("/account");
        return;
      }
    }
    // Closed without buying: everything stays as it was.
    if (outcome === "cancelled") logEvent("purchase_cancel", { plan });
    if (outcome === "failed") {
      logEvent("purchase_fail", { plan, reason: reason ?? "unknown" });
      setMessage({ text: m.purchaseFailed });
    }
    setBusy(false);
  }

  async function handleRestore() {
    setMessage(null);
    setBusy(true);
    const found = await restorePurchases();
    logEvent("restore_purchases", { result: found ? "found" : "not_found" });
    setMessage(
      found
        ? { text: m.restored }
        : { text: isAndroidApp() ? m.nothingToRestoreAndroid : m.nothingToRestore, signIn: true },
    );
    setBusy(false);
  }

  /** For whoever paid on another phone: their account brings the plan back.
   *  Signed in already, it was not with that account, so it is left first. */
  async function handleSignIn() {
    setBusy(true);
    if (user) await signOut();
    // Coming back here from there, "back" must not lead to the sign-in.
    const next = inside ? "/premium?restore=1" : `/premium?restore=1&${NOTHING_BEHIND}=1`;
    router.push(`/login?next=${encodeURIComponent(next)}`);
  }

  const storeName = isAndroidApp() ? "Google Play" : { es: "la App Store", en: "the App Store", fr: "l'App Store" }[locale];
  const charged = (plan: PlanId) => fill(c.charged[plan], { price: prices[plan]!.priceString });
  const headline = (plan: PlanId | undefined) => {
    const trial = plan && prices[plan]?.trialDays;
    return trial ? trialText(c.headlineTrial, trial) : c.headline;
  };
  const payLine = (plan: PlanId) => {
    const trial = prices[plan]!.trialDays;
    return fill(trial ? trialText(c.payTrial, trial) : c.pay, { charged: charged(plan) });
  };
  const subscriptionLine = (plan: PlanId) => {
    const trial = prices[plan]!.trialDays;
    return `${c.subscription} ${fill(trial ? trialText(c.cancelTrial, trial) : c.cancel, { store: storeName })}`;
  };

  /* The headline's size: the largest that keeps every version of it (one per
     kind of plan) in two lines, so it doesn't change with the plan either. */
  const headlines = [...new Set(offered.length ? offered.map(headline) : [c.headline])];
  const headlineKey = headlines.join("|");
  const headlineRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = headlineRef.current;
    if (!box) return;
    const measure = () => {
      for (const size of HEADLINE_SIZES) {
        box.style.fontSize = `calc(${size}px / var(--zoom))`;
        const tallest = Math.max(...[...box.children].map((line) => (line as HTMLElement).offsetHeight));
        if (tallest < size * HEADLINE_LINE * 2.5) break;
      }
    };
    return measureText([box], measure);
  }, [headlineKey]);

  const plansRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = plansRef.current;
    if (!box) return;
    const titles = [...box.querySelectorAll<HTMLElement>("[data-plan-title]")];
    const measure = () => {
      delete box.dataset.tight;
      for (const size of TITLE_SIZES) {
        box.style.setProperty("--plan-title", `calc(${size}px / var(--zoom))`);
        if (titles.every((title) => title.offsetHeight < 30)) return;
      }
      // Very long prices: the one per week moves down to the second line,
      // and leaves the whole first line to the title.
      box.dataset.tight = "";
    };
    return measureText(titles, measure);
  }, [store, locale]);

  const heroRef = useRef<HTMLDivElement>(null);
  const [showHero, setShowHero] = useState(false);
  useLayoutEffect(() => {
    const box = heroRef.current;
    if (!box) return;
    const measure = () => setShowHero(box.clientHeight >= HERO_MIN_HEIGHT);
    measure();
    const observer = new ResizeObserver(() => requestAnimationFrame(measure));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const small = "text-[calc(12px/var(--zoom))] leading-[calc(16px/var(--zoom))] text-muted";
  const link = "cursor-pointer px-1.5 py-1";

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-background" style={{ "--zoom": zoom } as CSSProperties}>
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+8px)] pt-[calc(env(safe-area-inset-top)+4px)]">
        <div className="relative z-10 flex h-11 shrink-0 items-center">
          {(inside || toTrial) && (
            <button
              type="button"
              onClick={goBack}
              aria-label={d.appLegal.back}
              className="-ml-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-foreground"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
          )}
        </div>

        <div ref={heroRef} aria-hidden className="relative -mt-11 min-h-0 flex-1 overflow-hidden">
          {showHero && (
            <>
              <div className="absolute left-1/2 top-1 w-[72%] max-w-[290px] -translate-x-1/2 overflow-hidden rounded-t-[38px] border-[6px] border-b-0 border-[#18181b] bg-background pt-4 dark:border-[#3f3f46]">
                {/* A real screen of the app: public/paywall (one per language and theme). */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/paywall/challenge-${locale}-${resolvedTheme}.webp`} alt="" width={620} height={1060} className="block w-full" />
              </div>
              <div className="absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--background)_8%,transparent)]" />
            </>
          )}
        </div>

        <div
          ref={headlineRef}
          style={{ lineHeight: HEADLINE_LINE }}
          className={cn("-mx-2 mt-2 grid shrink-0 text-center text-[calc(32px/var(--zoom))] font-bold tracking-[-0.03em]", !store && store !== null && "invisible")}
        >
          {headlines.map((text) => {
            const active = text === headline(selected);
            return (
              <h1 key={text} aria-hidden={!active} className={cn("self-end whitespace-pre-line [grid-area:1/1]", !active && "invisible")}>
                {text}
              </h1>
            );
          })}
        </div>

        <div className="mt-4 shrink-0">
          {store === undefined ? (
            <p role="status" className="flex h-[200px] items-center justify-center text-[calc(14px/var(--zoom))] text-muted">
              {m.loadingStore}
            </p>
          ) : store === null ? (
            <div role="alert" className="flex h-[200px] flex-col items-center justify-center rounded-2xl border-2 border-border px-5 text-center">
              <p className="text-[calc(14px/var(--zoom))] leading-snug text-muted">{p.pricesFailed}</p>
              <button type="button" onClick={retryStore} className="mt-3 h-11 cursor-pointer px-4 text-[calc(16px/var(--zoom))] font-semibold text-accent">
                {p.retry}
              </button>
            </div>
          ) : (
            <div ref={plansRef} role="radiogroup" aria-label={m.choosePlan} className="group/plans space-y-2.5 [--plan-title:calc(16px/var(--zoom))]">
              {offered.map((plan) => {
                const price = prices[plan]!;
                const active = plan === selected;
                const trial = price.trialDays;
                const saving = plan === "yearly" ? planSaving(plan, prices) : 0;
                const title = trial
                  ? saving
                    ? fill(c.tryAndSave, { n: saving })
                    : c.tryFree
                  : saving
                    ? fill(c.planAndSave, { plan: m.plans[plan], n: saving })
                    : m.plans[plan];
                const perWeek = formatPrice(pricePerWeek(price.price, plan), locale, price.currency);
                return (
                  <button
                    key={plan}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={busy}
                    onClick={() => {
                      void hapticTap();
                      setWanted(plan);
                      logEvent("plan_select", { plan });
                    }}
                    className={cn(
                      "block w-full cursor-pointer overflow-hidden rounded-2xl border-2 bg-surface text-left",
                      // The plan with the free trial keeps its colour, at half
                      // strength, while another one is chosen.
                      active ? "border-accent" : trial ? "border-accent/50" : "border-border",
                    )}
                  >
                    {trial ? (
                      <span
                        className={cn(
                          "block py-1 text-center text-[calc(12px/var(--zoom))] font-bold leading-[calc(16px/var(--zoom))] tracking-[0.04em] text-white",
                          active ? "bg-accent" : "bg-accent/50",
                        )}
                      >
                        {trialText(c.band, trial)}
                      </span>
                    ) : null}
                    <span className={cn("flex min-h-[58px] items-center gap-2 px-3 py-2", active ? "text-foreground" : "text-muted")}>
                      <span
                        aria-hidden
                        className={cn(
                          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                          active ? "border-accent bg-accent text-white" : "border-border dark:border-white/25",
                        )}
                      >
                        {active && <Check className="h-3 w-3" strokeWidth={3.5} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span data-plan-title className="block group-data-tight/plans:whitespace-nowrap text-[length:var(--plan-title)] font-semibold leading-[calc(20px/var(--zoom))] tracking-[-0.01em]">{title}</span>
                        {plan !== "weekly" && <span className="mt-0.5 block text-[calc(14px/var(--zoom))] leading-[calc(18px/var(--zoom))]">{charged(plan)}</span>}
                      </span>
                      {/* By the week, this is what is charged: it stands out with the plan. */}
                      <span
                        className={cn(
                          "shrink-0 whitespace-nowrap text-right text-[calc(12px/var(--zoom))] leading-[calc(16px/var(--zoom))] tabular-nums",
                          active && plan === "weekly" ? "text-foreground" : "text-muted",
                          plan !== "weekly" && "group-data-tight/plans:self-end",
                        )}
                      >
                        {fill(c.perWeek, { price: perWeek })}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={busy || !chosen}
          onClick={() => void handleContinue()}
          className="mt-4 flex h-[54px] w-full shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-accent text-[calc(17px/var(--zoom))] font-semibold text-white disabled:opacity-50"
        >
          {m.continue}
        </button>

        <div className={cn("mt-3 shrink-0 text-center", small)}>
          {offered.length > 0 && (
            <div className="-mx-1 grid">
              {offered.map((plan) => (
                <div key={plan} aria-hidden={plan !== selected} className={cn("[grid-area:1/1]", plan !== selected && "invisible")}>
                  <p>{payLine(plan)}</p>
                  <p className="mt-1 text-balance">{subscriptionLine(plan)}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-1.5">
            <DotRow>
              <button type="button" disabled={busy} onClick={() => void handleRestore()} className={link}>
                {c.restore}
              </button>
              <Link href="/terms" className={link}>
                {c.terms}
              </Link>
              {/* In the apps this page also has the switch for Google
                  Analytics and deleting the account: both have to be
                  possible without paying. */}
              <Link href="/privacy" className={link}>
                {c.privacy}
              </Link>
            </DotRow>
          </div>
        </div>
      </div>

      {message && (
        <div
          role="status"
          className="fixed inset-x-5 top-[calc(env(safe-area-inset-top)+8px)] z-50 mx-auto max-w-md rounded-2xl bg-foreground text-center text-background"
        >
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="block w-full cursor-pointer px-4 py-3 text-[calc(14px/var(--zoom))] leading-snug"
          >
            {message.text}
          </button>
          {message.signIn && (
            <div className="px-3 pb-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignIn()}
                className="h-11 w-full cursor-pointer rounded-xl bg-background text-[calc(15px/var(--zoom))] font-semibold text-foreground disabled:opacity-60"
              >
                {c.signIn}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
