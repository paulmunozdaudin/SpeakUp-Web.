import { WelcomeFlow } from "@/components/onboarding/welcome-flow";
import { AppOnly } from "@/components/web/app-only";
import { guidePictures } from "@/lib/guide-pictures";

/** The first-run questions of the apps (components/onboarding). */
export default function WelcomePage() {
  return (
    <AppOnly>
      <WelcomeFlow pictures={guidePictures()} />
    </AppOnly>
  );
}
