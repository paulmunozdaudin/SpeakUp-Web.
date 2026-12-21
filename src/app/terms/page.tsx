import { LegalPage } from "@/components/legal/legal-page";
import { getWebPrices } from "@/lib/lemonsqueezy/prices";
import { termsContent } from "@/content/legal/terms";

export const metadata = {
  title: "Terms of Use",
};

/** Prices are read from Lemon Squeezy, and checked again every 10 minutes. */
export const revalidate = 600;

export default async function TermsOfUsePage() {
  return <LegalPage content={termsContent(await getWebPrices())} />;
}
