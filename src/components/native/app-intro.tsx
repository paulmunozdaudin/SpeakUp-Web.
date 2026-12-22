/**
 * Loading screen of the native app: the logo, in the same place and size
 * as on the native launch screen, with a soft glow, its rings breathing
 * slowly and a fine ripple, over the name and the tagline. Plain markup animated by CSS
 * (globals.css, "#app-intro") so it is there from the first paint;
 * NativeBridge fades it out once the app is interactive. Shown once per
 * app launch, never on the website.
 */
export function AppIntro() {
  return (
    <div id="app-intro" aria-hidden>
      <span className="intro-glow" />
      <span className="intro-ripple" />
      <span className="intro-ripple intro-ripple-2" />
      <svg viewBox="0 0 24 24" width="124" height="124">
        <circle className="intro-ring intro-ring-3" cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <circle className="intro-ring intro-ring-2" cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <circle className="intro-ring intro-ring-1" cx="12" cy="12" r="5.3" fill="none" stroke="currentColor" strokeWidth="1.1" />
        <circle className="intro-core" cx="12" cy="12" r="2.6" fill="none" stroke="#a996fb" strokeWidth="1.3" />
        <circle className="intro-core" cx="12" cy="12" r="1" fill="#a996fb" />
      </svg>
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
