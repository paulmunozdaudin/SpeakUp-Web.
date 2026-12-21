"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Section } from "./section";
import { ProWaitlistForm } from "./pro-waitlist-form";
import { ManualPaymentNotice } from "@/components/billing/manual-payment-notice";
import { useDict, useLocale } from "@/lib/i18n";
import { PlanPicker, type PlanPrice } from "@/components/billing/plan-picker";
import { formatPrice, type PlanId } from "@/lib/plans";
import { useWebPlans } from "@/hooks/use-web-plans";
import { useUser } from "@/hooks/use-user";
import { startProCheckout, PRO_CHECKOUT_ENABLED } from "@/services/billing.service";
import { cn } from "@/utils/cn";

const HIGHLIGHTED_INDEX = 1; // "Premium"

export function Pricing() {
  const d = useDict();
  const { locale } = useLocale();
  const { user } = useUser();
  // Prices come from Lemon Squeezy; a plan without one isn't offered.
  const { plans, prices: webPrices, loading: pricesLoading, selected: plan, setSelected: setPlan } = useWebPlans();
  const prices = Object.fromEntries(
    plans.map((id) => {
      const { price, currency } = webPrices[id]!;
      return [id, { price, currency, priceString: formatPrice(price, locale, currency) }];
    }),
  ) as Partial<Record<PlanId, PlanPrice>>;
  const noPlans = !pricesLoading && plans.length === 0;
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState(false);

  async function handleProClick() {
    setCheckoutError(null);
    setNotConfigured(false);
    setCheckoutPending(true);
    const result = await startProCheckout(plan);
    if (!result.ok) {
      if (result.notConfigured) {
        setNotConfigured(true);
      } else {
        // The API only ever returns English debug strings (Lemon Squeezy
        // error messages) — never show those raw to a user browsing in
        // ES/FR, always the translated generic message instead.
        setCheckoutError(d.billing.checkoutError);
      }
      setCheckoutPending(false);
    }
    // On success the browser is already navigating away to Lemon Squeezy.
  }

  return (
    <Section
      id="pricing"
      eyebrow={d.landing.pricingEyebrow}
      title={d.landing.pricingTitle}
      description={d.landing.pricingDescription}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {d.landing.plans.map((tier, index) => {
          const highlighted = index === HIGHLIGHTED_INDEX;
          const isTrialCard = index === 0;
          return (
            <div
              key={tier.name}
              className={cn(
                "relative flex flex-col rounded-2xl border bg-surface p-8",
                highlighted
                  ? "border-accent shadow-xl shadow-accent/10"
                  : "border-border",
              )}
            >
              {highlighted && (
                <Badge
                  tone="accent"
                  className="absolute -top-3 left-1/2 -translate-x-1/2"
                >
                  {d.landing.mostPopular}
                </Badge>
              )}
              <h3 className="font-semibold">{tier.name}</h3>
              {highlighted ? (
                // Premium comes in three billing periods: pick one here.
                <div className="mt-5">
                  {pricesLoading || noPlans ? (
                    <p className="rounded-2xl bg-background px-4 py-6 text-center text-sm text-muted">
                      {pricesLoading ? d.premium.loadingStore : d.premium.webPricesUnavailable}
                    </p>
                  ) : (
                    <PlanPicker prices={prices} selected={plan} onSelect={setPlan} disabled={checkoutPending} />
                  )}
                </div>
              ) : (
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight">
                    {tier.price}
                  </span>
                  <span className="text-sm text-muted">{tier.period}</span>
                </div>
              )}
              <p className="mt-2 text-sm text-muted">{tier.description}</p>
              <ul className="mt-6 flex-1 space-y-3">
                {tier.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2.5 text-sm"
                  >
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    {feature}
                  </li>
                ))}
              </ul>

              {highlighted && !PRO_CHECKOUT_ENABLED ? (
                <ProWaitlistForm />
              ) : highlighted && user ? (
                <div className="mt-8">
                  <Button
                    variant="primary"
                    className="w-full"
                    loading={checkoutPending}
                    disabled={pricesLoading || noPlans}
                    onClick={handleProClick}
                  >
                    {checkoutPending ? d.profile.redirecting : tier.cta}
                  </Button>
                  {checkoutError && (
                    <p className="mt-2 text-xs text-red-500">
                      {checkoutError}
                    </p>
                  )}
                  {notConfigured && <ManualPaymentNotice />}
                </div>
              ) : (
                <Link href={isTrialCard ? "/practice" : "/signup"} className="mt-8">
                  <Button
                    variant={highlighted ? "primary" : "secondary"}
                    className="w-full"
                  >
                    {tier.cta}
                  </Button>
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
