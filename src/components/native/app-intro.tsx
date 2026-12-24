import { EloqMark } from "@/components/ui/eloq-mark";

/**
 * Loading screen of the native app: the logo, in the same place and size
 * as on the native launch screen, with a soft glow and breathing
 * slowly, over the name and the tagline. Plain markup animated by CSS
 * (globals.css, "#app-intro") so it is there from the first paint;
 * NativeBridge fades it out once the app is interactive. Shown once per
 * app launch, never on the website.
 */
export function AppIntro() {
  return (
    <div id="app-intro" aria-hidden>
      <span className="intro-glow" />
      <EloqMark size={124} className="intro-mark" />
      {/* One per language; the head script picks which one shows. */}
      <span className="intro-rule" />
      <p className="intro-name">Eloq</p>
      <p className="intro-tagline">
        <span lang="es">Habla para que te escuchen.</span>
        <span lang="fr">Parle pour qu&apos;on t&apos;écoute.</span>
        <span lang="en">Speak so people listen.</span>
      </p>
    </div>
  );
}
