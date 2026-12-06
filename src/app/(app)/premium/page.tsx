"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Crown, Infinity as InfinityIcon, ListChecks, Settings, Undo2, X } from "lucide-react";
import { useImmersive } from "@/hooks/use-immersive";
import { useNativeApp } from "@/hooks/use-native-app";
import { usePremium } from "@/hooks/use-premium";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { useUser } from "@/hooks/use-user";
import { useWebPlans } from "@/hooks/use-web-plans";
import { useDict, useLocale } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { hapticSuccess } from "@/lib/native";
import { DEFAULT_PLAN, formatEuros, PLAN_IDS, PLANS, type PlanId } from "@/lib/plans";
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

const BENEFIT_ICONS = [ListChecks, InfinityIcon, Undo2];

/**
 * The Premium screen: what it gives, the three plans and one button. In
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
  // Free practice used: there is nowhere to go back to (see PaywallGate),
  // so the close button gives way to Settings — account, sign-in to
  // restore a plan bought elsewhere, legal.
  const quota = useFreeQuota();
  const hardLocked = quota !== null && quota.left === 0;

  // On the website only the plans with a checkout behind them are offered.
  const { plans: webPlans, selected, setSelected } = useWebPlans(!native);
  // undefined: still asking the App Store; null: it has no products.
  const [store, setStore] = useState<Partial<Record<PlanId, StoreProduct>> | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [manualPayment, setManualPayment] = useState(false);
  // Why they are here: the free practice is used (?limit=1), or they just
  // saw their score and the full analysis is locked (?from=result).
  const [reason, setReason] = useState<"limit" | "result" | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReason(params.get("from") === "result" ? "result" : params.get("limit") === "1" ? "limit" : null);
  }, []);

  useEffect(() => {
    if (!native) return;
    let cancelled = false;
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
    };
  }, [native]);

  // In the app: what the App Store reports. On the website: our own prices.
  const prices: Partial<Record<PlanId, PlanPrice>> = {};
  // (Also our own when the App Store has no products yet, so the plans can
  // still be seen — the button stays off.)
  for (const plan of PLAN_IDS) {
    if (native && store) {
      if (store[plan]) prices[plan] = store[plan];
    } else if (native || webPlans.includes(plan)) {
      prices[plan] = { price: PLANS[plan].price, priceString: formatEuros(PLANS[plan].price, locale) };
    }
  }
  const storeLoading = native && store === undefined;
  const storeMissing = native && store === null;
  const chosen = prices[selected];

  function close() {
    if (window.history.length > 1) router.back();
    else router.push(native ? "/home" : "/profile");
  }

  async function handleContinue() {
    setMessage(null);
    setManualPayment(false);
    setBusy(true);
    if (native) {
      const outcome = await purchasePlan(selected);
      if (outcome === "purchased") void hapticSuccess();
      if (outcome === "failed") setMessage({ tone: "error", text: m.purchaseFailed });
      setBusy(false);
      return;
    }
    const result = await startProCheckout(selected);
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
    setMessage({ tone: found ? "info" : "error", text: found ? m.restored : m.nothingToRestore });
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

  return (
    <div className={native && !premium.isPremium ? "relative mx-auto max-w-md pb-36" : "relative mx-auto max-w-md pb-4"}>
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-4 -top-24 -z-10 h-[460px] bg-[radial-gradient(ellipse_110%_70%_at_50%_0%,color-mix(in_srgb,#facc15_16%,transparent)_0%,transparent_70%)]"
      />
      {hardLocked ? (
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
      </div>

      {reason && !premium.isPremium && (
        <p className="mt-4 rounded-2xl bg-[#facc15]/15 px-4 py-2.5 text-center text-[13.5px] font-semibold text-[var(--xp)]">
          {reason === "result" ? d.appUi.resultLockedBanner : d.appUi.limitReached}
        </p>
      )}

      <ul className="mt-4 space-y-3 rounded-3xl bg-surface p-3.5">
        {m.benefits.map((benefit, index) => {
          const Icon = BENEFIT_ICONS[index] ?? Check;
          return (
            <li key={benefit.title} className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#facc15]/15 text-[var(--xp)]">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold leading-tight">{benefit.title}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{benefit.text}</span>
              </span>
            </li>
          );
        })}
      </ul>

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
          ) : (
            <PlanPicker prices={prices} selected={selected} onSelect={setSelected} disabled={busy} />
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
                  onClick={handleContinue}
                  className="flex h-[54px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-accent text-base font-semibold text-white shadow-[0_18px_40px_-16px_var(--accent)] disabled:opacity-50"
                >
                  {m.continue}
                </button>
              )}
              <p className="mt-2.5 text-center text-[11.5px] leading-snug text-muted">
                {storeMissing
                  ? m.storeUnavailable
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

      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted">
        {native && (
          <button type="button" disabled={busy} onClick={handleRestore} className="cursor-pointer underline underline-offset-4">
            {m.restore}
          </button>
        )}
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
