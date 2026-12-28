import { TrialFlow } from "@/components/billing/trial/trial-flow";
import { AppOnly } from "@/components/web/app-only";

/** The two screens about the free trial (components/billing/trial). */
export default function TrialPage() {
  return (
    <AppOnly>
      <TrialFlow />
    </AppOnly>
  );
}
