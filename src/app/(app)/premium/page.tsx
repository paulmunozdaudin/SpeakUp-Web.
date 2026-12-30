"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Crown, Settings } from "lucide-react";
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
import { restorePurchases } from "@/lib/purchases";
import { startProCheckout } from "@/services/billing.service";
import { ManualPaymentNotice } from "@/components/billing/manual-payment-notice";
import { AppPaywall } from "@/components/billing/app-paywall";
import { PlanPicker } from "@/components/billing/plan-picker";
import { PremiumCarousel } from "@/components/billing/premium-carousel";
import { PAYWALL_COPY } from "@/lib/paywall-copy";
import { getSession } from "@/services/sessions.service";
import { useSessions } from "@/hooks/use-sessions";
import { computeChallengeProgress } from "@/lib/challenges";
import { isChallengeType } from "@/lib/paywall-entry";
import type { ChallengeType } from "@/types";
import { scoreLabelKey } from "@/utils/score";


/**
 * /premium. In the apps, without Premium: the only paywall, on a screen of
 * its own (AppPaywall). With Premium there is nothing to see: on to Home.
 * On the website (previews only), the plans, paid at the Lemon Squeezy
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
  const { prices, loaded: webLoaded, selected, setSelected } = useWebPlans(!native);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error"; text: string } | null>(null);
  const [manualPayment, setManualPayment] = useState(false);
  // Why they are here: the free practice is used (?limit=1), or they just
  // saw their score and the full analysis is locked (?from=result).
  const [reason, setReason] = useState<"limit" | "result" | "challenge" | "daily" | "level" | "practice" | null>(null);
  const [challenge, setChallenge] = useState<ChallengeType | null>(null);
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
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Seen by someone who could buy: counted once per visit.
  const counted = useRef(false);
  useEffect(() => {
    if (premium.loading || userLoading || premium.isPremium || counted.current) return;
    counted.current = true;
    logEvent("paywall_view", { from: new URLSearchParams(window.location.search).get("from") ?? "other" });
  }, [premium.loading, premium.isPremium, userLoading]);
  const p = PAYWALL_COPY[locale];

  const storeMissing = webLoaded && Object.keys(prices).length === 0;
  const chosen = prices[selected];

  const selling = !premium.loading && !userLoading && !premium.isPremium;
  // In the apps the paywall counts itself.
  useScreen(selling && !native ? "paywall_plans" : null);

  // Whoever already pays goes Home, however they got here. Not while the
  // paywall is buying: it says where to next (without an account, to create
  // it), and both ways at once would step on each other.
  const [buying, setBuying] = useState(false);
  useEffect(() => {
    if (premium.isPremium && !buying) router.replace("/home");
  }, [premium.isPremium, buying, router]);

  async function handleContinue() {
    const plan = selected;
    setMessage(null);
    setManualPayment(false);
    setBusy(true);
    const result = await startProCheckout(plan);
    if (!result.ok) {
      if (result.notConfigured) setManualPayment(true);
      else setMessage({ tone: "error", text: d.billing.checkoutError });
      setBusy(false);
    }
    // On success the browser is already on its way to the checkout.
  }

  // Back from "already have an account": if the account has no Premium, the
  // store on this phone is asked too (found, the redirect above takes over).
  const [restoreTried, setRestoreTried] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("restore") !== "1") return;
    if (premium.loading || userLoading || premium.isPremium) return;
    if (!native || restoreTried) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRestoreTried(true);
    void restorePurchases().then((found) => {
      logEvent("restore_purchases", { result: found ? "found" : "not_found" });
      if (found) router.replace("/home");
    });
  }, [premium.loading, premium.isPremium, userLoading, native, restoreTried, router]);

  // The apps sell on a screen of their own.
  if (native && (!premium.isPremium || buying)) return <AppPaywall onBuying={setBuying} />;
  if (premium.isPremium) return null;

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
    <div className="relative mx-auto max-w-md pb-4">
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-4 -top-24 -z-10 h-[460px] bg-[radial-gradient(ellipse_110%_70%_at_50%_0%,color-mix(in_srgb,#facc15_16%,transparent)_0%,transparent_70%)]"
      />
      {/* Nothing to go back to without Premium: Settings instead (deleting
          the account, permissions, legal), with or without an account. */}
      <Link
        href="/settings"
        aria-label={d.appUi.settings}
        className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted"
      >
        <Settings className="h-5 w-5" />
      </Link>

      <div className="-mt-7 text-center">
        <span className="mx-auto flex h-[60px] w-[60px] items-center justify-center rounded-[20px] bg-[linear-gradient(140deg,#fde047,#f59e0b)] text-[#422006] shadow-[0_18px_50px_-14px_#f59e0b]">
          <Crown className="h-7 w-7" />
        </span>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.1em] text-[var(--xp)]">{m.name}</p>
        <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight">{m.title}</h1>
        <p className="mx-auto mt-1.5 max-w-xs text-[14px] leading-snug text-muted">{m.subtitle}</p>
        {/* Google Play asks for it to be said plainly. */}
        <p className="mx-auto mt-2 max-w-xs text-[14px] font-semibold leading-snug">{p.subscriptionNeeded}</p>
      </div>

      {score !== undefined && (
        <p className="mx-auto mt-4 w-fit rounded-full bg-surface px-4 py-1.5 text-[14px] font-semibold">
          {fill(d.appUi.paywallScore, { score, label: d.scoreLabels[scoreLabelKey(score)] })}
        </p>
      )}

      {contextText && (
        <p className="mt-4 rounded-2xl bg-[#facc15]/15 px-4 py-2.5 text-center text-[13.5px] font-semibold text-[var(--xp)]">
          {contextText}
        </p>
      )}

      <h2 className="mb-3 mt-5 px-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted">
        {m.choosePlan}
      </h2>
      <PlanPicker
        prices={prices}
        selected={selected}
        onSelect={(plan) => {
          setSelected(plan);
          logEvent("plan_select", { plan });
        }}
        disabled={busy}
      />

      <div className="mt-5">
        {!userLoading && !user ? (
          <Link
            href="/signup"
            className="flex h-[54px] w-full items-center justify-center rounded-[18px] bg-accent text-base font-semibold text-white"
          >
            {m.webAccount}
          </Link>
        ) : (
          <button
            type="button"
            disabled={busy || storeMissing || !chosen}
            onClick={() => void handleContinue()}
            className="flex h-[54px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-accent text-base font-semibold text-white shadow-[0_18px_40px_-16px_var(--accent)] disabled:opacity-50"
          >
            {m.continue}
          </button>
        )}
        <p className="mt-2.5 text-center text-[11.5px] leading-snug text-muted">
          {storeMissing ? m.storeUnavailable : chosen ? fill(m.renews, { price: chosen.priceString, per: m.per[selected] }) : ""}
        </p>
      </div>

      {message && (
        <p className="mt-3 rounded-2xl bg-danger/10 px-4 py-2.5 text-center text-sm text-danger">{message.text}</p>
      )}
      {manualPayment && <ManualPaymentNotice />}

      <PremiumCarousel className="mt-6" />

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted">
        <Link href="/terms" className="underline underline-offset-4">
          {d.appLegal.terms}
        </Link>
        <Link href="/privacy" className="underline underline-offset-4">
          {d.appLegal.privacy}
        </Link>
      </div>
    </div>
  );
}
