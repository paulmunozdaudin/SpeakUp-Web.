import { Sidebar } from "@/components/app/sidebar";
import { AiConsentSheet } from "@/components/native/ai-consent-sheet";
import { PaywallGate } from "@/components/billing/paywall-gate";

/**
 * Shared shell for all authenticated pages.
 * Route protection happens in src/proxy.ts; this layout is pure chrome.
 */
export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1">
      <Sidebar />
      <main className="native-main min-w-0 flex-1 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(3.5rem+env(safe-area-inset-top))] md:ml-64 md:pb-8 md:pt-0">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 md:py-10">
          {children}
        </div>
      </main>
      <AiConsentSheet />
      <PaywallGate />
    </div>
  );
}
