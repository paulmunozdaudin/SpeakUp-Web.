import { LegalPage } from "@/components/legal/legal-page";
import { getWebPrices } from "@/lib/lemonsqueezy/prices";
import { parentsContent } from "@/content/legal/parents";

export const metadata = {
  title: "Eloq para padres",
  description: "Qué es Eloq, cuánto cuesta y cómo se paga.",
};

/** Prices are read from Lemon Squeezy, and checked again every 10 minutes. */
export const revalidate = 600;

export default async function ParentsPage() {
  return <LegalPage content={parentsContent(await getWebPrices())} />;
}
