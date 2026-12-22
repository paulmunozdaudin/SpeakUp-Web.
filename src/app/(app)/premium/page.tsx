"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Crown, RotateCcw, Settings, Users, X } from "lucide-react";
import { useImmersive } from "@/hooks/use-immersive";
import { useNativeApp } from "@/hooks/use-native-app";
import { usePremium } from "@/hooks/use-premium";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { useUser } from "@/hooks/use-user";
import { useWebPlans } from "@/hooks/use-web-plans";
import { useScreen } from "@/hooks/use-screen";
import { logEvent } from "@/lib/analytics";
import { useDict, useLocale } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { hapticSuccess, isAndroidApp } from "@/lib/native";
import { DEFAULT_PLAN, PLAN_IDS, type PlanId } from "@/lib/plans";
import {
  loadStoreProducts,
  manageSubscription,
  purchasePlan,
  restorePurchases,
  type StoreProduct,
} from "@/lib/purchases";
import { openBillingPortal, startProCheckout } from "@/services/billing.service";
import { ManualPaymentNotice } from "@/components/billing/manual-payment-notice";
import { PlanPicker, type PlanPrice } from "@/components/billing/plan-picker";
import { PremiumCarousel } from "@/components/billing/premium-carousel";
import { AskParentsSheet } from "@/components/billing/ask-parents-sheet";
import { PAYWALL_COPY, storeCopy } from "@/lib/paywall-copy";
import { scheduleTrialReminder } from "@/lib/reminders";
import { getSession } from "@/services/sessions.service";
import { useSessions } from "@/hooks/use-sessions";
import { computeChallengeProgress } from "@/lib/challenges";
import { isChallengeType } from "@/lib/paywall-entry";
import type { ChallengeType } from "@/types";
import { scoreLabelKey } from "@/utils/score";


/**
 * The Premium screen, the only paywall: what it gives, the three plans and
 * one button. Without Premium it can't be closed: where the X would be there
 * is Settings (deleting the account, permissions), also without an account.
 * Someone who already has Premium gets the X to go back. In
 * the iOS app the purchase goes through Apple (StoreKit) and the prices
 * come from the App Store; on the website it goes to the Lemon Squeezy
 * checkout, which needs an account.
 */
export default function PremiumPage() {
  const d = useDict();
  const m = d.premium;
  const { locale } = useLocale();
  const router = useRouter();
  const native = useNativeApp();
  useImmersive(native);
  const { user, loading: userLoading } = useUser();
  const premium = usePremium();
  // Free practice used (in the apps there is none): see PaywallGate.
  const quota = useFreeQuota();
  const hardLocked = quota !== null && quota.left === 0;
  const { sessions } = useSessions();
  const progress = computeChallengeProgress(sessions);

  // On the website only the plans with a checkout behind them are offered.
  const { prices: webPrices, loaded: webLoaded, selected, setSelected } = useWebPlans(!native);
  // undefined: still asking the App Store; null: it has no products.
  const [store, setStore] = useState<Partial<Record<PlanId, StoreProduct>> | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [manualPayment, setManualPayment] = useState(false);
  // Why they are here: the free practice is used (?limit=1), or they just
  // saw their score and the full analysis is locked (?from=result).
  const [reason, setReason] = useState<"limit" | "result" | "challenge" | "daily" | "level" | "practice" | null>(null);
  const [challenge, setChallenge] = useState<ChallengeType | null>(null);
  // Development only: ?previewTrial shows the yearly plan's free trial in a
  // browser, where the App Store (and its trial) isn't available.
  const [previewTrial, setPreviewTrial] = useState(false);
  // The practice that brought them here (?id=), to show its score.
  const [score, setScore] = useState<number | undefined>(undefined);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("id");
    if (sessionId) {
      getSession(sessionId)
        .then((found) => {
          if (found) setScore(found.analysis.overallScore);
        })
        .catch(() => {});
    }
    /* eslint-disable react-hooks/set-state-in-effect */
    const from = params.get("from");
    setReason(
      from === "result" || from === "challenge" || from === "daily" || from === "level" || from === "practice"
        ? from
        : params.get("limit") === "1"
          ? "limit"
          : null,
    );
    const c = params.get("c");
    if (isChallengeType(c)) setChallenge(c);
    setPreviewTrial(process.env.NODE_ENV !== "production" && params.has("previewTrial"));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Seen by someone who could buy: counted once per visit.
  const counted = useRef(false);
  useEffect(() => {
    if (premium.loading || userLoading || premium.isPremium || counted.current) return;
    counted.current = true;
    logEvent("paywall_view", { from: new URLSearchParams(window.location.search).get("from") ?? "other" });
  }, [premium.loading, premium.isPremium, userLoading]);
  const p = storeCopy(PAYWALL_COPY[locale]);
  const [parentsOpen, setParentsOpen] = useState(false);

  // Asks the store for the plans; "Try again" asks once more. A store that
  // never answers counts as "no prices" after a while, so there is always
  // a way to retry (an answer that comes later is still used).
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    const giveUp = window.setTimeout(() => setStore((current) => (current === undefined ? null : current)), 12_000);
    loadStoreProducts().then((products) => {
      if (cancelled) return;
      setStore(products);
      // Preselect a plan the store actually offers.
      if (products && !products[DEFAULT_PLAN]) {
        const first = PLAN_IDS.find((plan) => products[plan]);
        if (first) setSelected(first);
      }
    });
    return () => {
      cancelled = true;
      window.clearTimeout(giveUp);
    };
  }, [native, attempt, setSelected]);

  function retryStore() {
    setMessage(null);
    setStore(undefined);
    setAttempt((n) => n + 1);
  }

  // No prices, and the connection comes back or the person returns to the
  // app: asked again without having to tap.
  useEffect(() => {
    if (!native || store !== null) return;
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
  }, [native, store]);

  // No price is ever written in the code. In the app: what the store
  // (App Store / Google Play) reports. On the website: Lemon Squeezy.
  const prices: Partial<Record<PlanId, PlanPrice>> = {};
  for (const plan of PLAN_IDS) {
    if (native) {
      if (store?.[plan]) prices[plan] = store[plan];
    } else if (webPrices[plan]) {
      prices[plan] = webPrices[plan];
    }
  }
  if (previewTrial && prices.yearly) prices.yearly = { ...prices.yearly, trialDays: 3 };
  const canAskParents = native || previewTrial;

  const storeLoading = native && store === undefined;
  // No prices to show: the store (apps) or Lemon Squeezy (website) didn't answer.
  const storeMissing = native ? store === null : webLoaded && Object.keys(prices).length === 0;
  const chosen = prices[selected];

  const selling = !premium.loading && !userLoading && !premium.isPremium;
  useScreen(premium.isPremium ? "premium_active" : !selling ? null : parentsOpen ? "ask_parents" : "paywall_plans");

  /** Only with Premium. Back to where they were — or into the app, when
   *  Premium started right here (behind there is only the welcome). */
  function close() {
    if (native && counted.current) router.replace("/home");
    else if (window.history.length > 1) router.back();
    else router.push(native ? "/home" : "/profile");
  }

  async function handleContinue() {
    const plan = selected;
    setMessage(null);
    setManualPayment(false);
    setBusy(true);
    if (native) {
      const trial = prices[plan]?.trialDays;
      logEvent("begin_checkout", { plan });
      const outcome = await purchasePlan(plan, trial);
      if (outcome === "purchased") {
        void hapticSuccess();
        logEvent(trial ? "trial_start" : "subscription_start", { plan });
        if (trial) void scheduleTrialReminder(trial, { title: p.trial.reminderTitle, body: p.trial.reminderBody });
        // Paid without an account (a new person, straight from the first
        // questions): next, the account, so Premium follows them to any
        // phone. The purchase itself already belongs to their Apple ID /
        // Google account, so "Restore purchases" keeps working too.
        if (!user) {
          router.push("/account");
          return;
        }
      }
      if (outcome === "cancelled") logEvent("purchase_cancel", { plan });
      if (outcome === "failed") logEvent("purchase_fail", { plan });
      if (outcome === "failed") setMessage({ tone: "error", text: m.purchaseFailed });
      setBusy(false);
      return;
    }
    const result = await startProCheckout(plan);
    if (!result.ok) {
      if (result.notConfigured) setManualPayment(true);
      else setMessage({ tone: "error", text: d.billing.checkoutError });
      setBusy(false);
    }
    // On success the browser is already on its way to the checkout.
  }

  async function handleRestore() {
    setMessage(null);
    setBusy(true);
    const found = await restorePurchases();
    logEvent("restore_purchases", { result: found ? "found" : "not_found" });
    setMessage({ tone: found ? "info" : "error", text: found ? m.restored : isAndroidApp() ? m.nothingToRestoreAndroid : m.nothingToRestore });
    setBusy(false);
  }

  async function handleManage() {
    setBusy(true);
    if (premium.source === "device") await manageSubscription();
    else {
      const result = await openBillingPortal();
      if (!result.ok) setMessage({ tone: "error", text: d.billing.portalError });
    }
    setBusy(false);
  }

  // Back from "already have an account": if the account (or, in the app,
  // the store on this phone) has Premium, straight into the app.
  const [restoreTried, setRestoreTried] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("restore") !== "1") return;
    if (premium.loading || userLoading) return;
    if (premium.isPremium) {
      router.replace("/home");
      return;
    }
    if (!native || restoreTried) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRestoreTried(true);
    void restorePurchases().then((found) => {
      logEvent("restore_purchases", { result: found ? "found" : "not_found" });
      if (found) router.replace("/home");
    });
  }, [premium.loading, premium.isPremium, userLoading, native, restoreTried, router]);

  const parentsSheet = parentsOpen && <AskParentsSheet onClose={() => setParentsOpen(false)} />;

  // One line on what brought them here: what they were about to do, or how
  // far they have come — never the same generic "limit reached" each time.
  const a = d.appUi;
  const nextLevelName = progress.level.next === null ? null : d.challenges.levels[progress.level.index + 1];
  const toNext = progress.level.next === null ? 0 : progress.level.next - progress.xp;
  const contextText: string | null =
    reason === "result"
      ? a.resultLockedBanner
      : reason === "challenge" && challenge
        ? fill(a.paywallChallenge, { name: d.challenges.types[challenge].name })
        : reason === "daily" && challenge
          ? fill(a.paywallDaily, { name: d.challenges.types[challenge].name })
          : reason === "level" && nextLevelName
            ? fill(a.paywallLevel, { xp: toNext, level: nextLevelName })
            : reason === "practice"
              ? a.paywallPractice
              : // In the apps there is no free practice (limit 0): someone
                // new has not "done their first practice", so no line.
                (reason === "limit" || hardLocked) && !(quota?.limit === 0 && progress.xp === 0)
                ? progress.xp > 0 && nextLevelName
                  ? fill(a.paywallProgress, { xp: progress.xp, level: nextLevelName })
                  : a.limitReached
                : null;

  return (
    <div className={native && !premium.isPremium ? "relative mx-auto max-w-md pb-52" : "relative mx-auto max-w-md pb-4"}>
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-4 -top-24 -z-10 h-[460px] bg-[radial-gradient(ellipse_110%_70%_at_50%_0%,color-mix(in_srgb,#facc15_16%,transparent)_0%,transparent_70%)]"
      />
      {!premium.isPremium ? (
        // Nothing to go back to without Premium: Settings instead (deleting
        // the account, permissions, legal), with or without an account.
        <Link
          href="/settings"
          aria-label={d.appUi.settings}
          className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted"
        >
          <Settings className="h-5 w-5" />
        </Link>
      ) : (
        <button
          type="button"
          onClick={close}
          aria-label={m.close}
          className="-ml-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-surface text-muted"
        >
          <X className="h-5 w-5" />
        </button>
      )}

      <div className="-mt-7 text-center">
        <span className="mx-auto flex h-[60px] w-[60px] items-center justify-center rounded-[20px] bg-[linear-gradient(140deg,#fde047,#f59e0b)] text-[#422006] shadow-[0_18px_50px_-14px_#f59e0b]">
          <Crown className="h-7 w-7" />
        </span>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.1em] text-[var(--xp)]">{m.name}</p>
        <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight">
          {premium.isPremium ? m.activeTitle : m.title}
        </h1>
        <p className="mx-auto mt-1.5 max-w-xs text-[14px] leading-snug text-muted">
          {premium.isPremium ? m.activeText : m.subtitle}
        </p>
        {/* Google Play asks for it to be said plainly. */}
        {!premium.isPremium && (
          <p className="mx-auto mt-2 max-w-xs text-[14px] font-semibold leading-snug">{p.subscriptionNeeded}</p>
        )}
      </div>

      {score !== undefined && !premium.isPremium && (
        <p className="mx-auto mt-4 w-fit rounded-full bg-surface px-4 py-1.5 text-[14px] font-semibold">
          {fill(d.appUi.paywallScore, { score, label: d.scoreLabels[scoreLabelKey(score)] })}
        </p>
      )}

      {contextText && !premium.isPremium && (
        <p className="mt-4 rounded-2xl bg-[#facc15]/15 px-4 py-2.5 text-center text-[13.5px] font-semibold text-[var(--xp)]">
          {contextText}
        </p>
      )}

      {premium.isPremium && <PremiumCarousel className="mt-5" active />}

      {premium.isPremium ? (
        // An account-level plan bought on the website is managed there.
        (premium.source === "device" || !native) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleManage}
            className="mt-5 flex h-[54px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-surface text-base font-semibold disabled:opacity-60"
          >
            {m.manage}
          </button>
        )
      ) : (
        <>
          <h2 className="mb-3 mt-5 px-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
            {m.choosePlan}
          </h2>
          {storeLoading ? (
            <p className="rounded-2xl bg-surface px-4 py-6 text-center text-sm text-muted">{m.loadingStore}</p>
          ) : native && storeMissing ? (
            <div role="alert" className="rounded-2xl bg-surface px-4 py-5 text-center">
              <p className="text-[14px] leading-snug text-muted">{p.pricesFailed}</p>
              <button
                type="button"
                onClick={retryStore}
                className="mt-3.5 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent-soft px-5 text-[15px] font-semibold text-accent"
              >
                <RotateCcw className="h-4 w-4" />
                {p.retry}
              </button>
            </div>
          ) : (
            <PlanPicker prices={prices} selected={selected} onSelect={(plan) => {
                setSelected(plan);
                logEvent("plan_select", { plan });
              }} disabled={busy} />
          )}

          {/* In the app the button stays at the bottom of the screen. */}
          <div
            className={
              native
                ? "fixed inset-x-0 bottom-0 z-30 bg-[linear-gradient(to_top,var(--background)_78%,transparent)] px-5 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-7"
                : "mt-5"
            }
          >
            <div className="mx-auto max-w-md">
              {!native && !userLoading && !user ? (
                <Link
                  href="/signup"
                  className="flex h-[54px] w-full items-center justify-center rounded-[18px] bg-accent text-base font-semibold text-white"
                >
                  {m.webAccount}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={busy || storeLoading || storeMissing || !chosen}
                  onClick={() => void handleContinue()}
                  className="flex h-[54px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-accent text-base font-semibold text-white shadow-[0_18px_40px_-16px_var(--accent)] disabled:opacity-50"
                >
                  {chosen?.trialDays ? fill(p.ctaTrial, { n: chosen.trialDays }) : m.continue}
                </button>
              )}
              {canAskParents && (
                <button
                  type="button"
                  onClick={() => setParentsOpen(true)}
                  className="mt-2.5 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-border bg-background text-[15.5px] font-semibold"
                >
                  <Users className="h-[18px] w-[18px]" />
                  {p.parents.button}
                </button>
              )}
              <p className="mt-2.5 text-center text-[11.5px] leading-snug text-muted">
                {storeMissing
                  ? native
                    ? ""
                    : m.storeUnavailable
                  : chosen?.trialDays
                    ? fill(p.trial.legal, { n: chosen.trialDays, price: chosen.priceString })
                    : chosen && !storeLoading
                      ? fill(m.renews, { price: chosen.priceString, per: m.per[selected] })
                      : ""}
              </p>
            </div>
          </div>
        </>
      )}

      {message && (
        <p
          className={
            message.tone === "error"
              ? "mt-3 rounded-2xl bg-danger/10 px-4 py-2.5 text-center text-sm text-danger"
              : "mt-3 rounded-2xl bg-success/10 px-4 py-2.5 text-center text-sm text-success"
          }
        >
          {message.text}
        </p>
      )}
      {manualPayment && <ManualPaymentNotice />}

      {/* Below the plans, so the full price is on screen from the start on
          small phones too, not only the free days. */}
      {!premium.isPremium && <PremiumCarousel className="mt-6" />}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted">
        {native && (
          <button type="button" disabled={busy} onClick={handleRestore} className="cursor-pointer underline underline-offset-4">
            {m.restore}
          </button>
        )}
        {/* In the apps, someone who already has an account (a new phone, a
            reinstall): sign in, and the plan they have comes back without
            paying. The website is left as it is. */}
        {native && !userLoading && !user && !premium.isPremium && (
          <Link href={`/login?next=${encodeURIComponent("/premium?restore=1")}`} className="underline underline-offset-4">
            {d.onboarding.haveAccount}
          </Link>
        )}
        <Link href="/terms" className="underline underline-offset-4">
          {d.appLegal.terms}
        </Link>
        <Link href="/privacy" className="underline underline-offset-4">
          {d.appLegal.privacy}
        </Link>
      </div>
      {parentsSheet}
    </div>
  );
}
