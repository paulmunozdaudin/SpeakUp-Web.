/**
 * Loading screen of the native app: the logo, in the same place and size
 * as on the native launch screen, vibrating in short bursts while the app
 * gets ready. Plain markup animated by CSS (globals.css,
 * "#app-intro") so it is there from the first paint; NativeBridge fades it
 * out once the app is interactive. Shown once per app launch, never on the
 * website.
 */
export function AppIntro() {
  return (
    <div id="app-intro" aria-hidden>
      <svg viewBox="0 0 24 24" width="124" height="124">
        <circle className="intro-ring intro-ring-3" cx="12" cy="12" r="10.5" fill="none" stroke="#ffffff" strokeWidth="1.1" />
        <circle className="intro-ring intro-ring-2" cx="12" cy="12" r="8" fill="none" stroke="#ffffff" strokeWidth="1.1" />
        <circle className="intro-ring intro-ring-1" cx="12" cy="12" r="5.3" fill="none" stroke="#ffffff" strokeWidth="1.1" />
        <circle className="intro-core" cx="12" cy="12" r="2.6" fill="none" stroke="#a996fb" strokeWidth="1.3" />
        <circle className="intro-core" cx="12" cy="12" r="1" fill="#a996fb" />
      </svg>
    </div>
  );
}
