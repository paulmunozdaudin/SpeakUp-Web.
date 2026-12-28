"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { useLightScreen } from "@/components/theme/theme-provider";
import { useAndroidBack } from "@/hooks/use-android-back";
import { usePremium } from "@/hooks/use-premium";
import { useScreen } from "@/hooks/use-screen";
import { useLocale } from "@/lib/i18n";
import { lastStoreProducts, offersTrial } from "@/lib/purchases";
import { openCurtain } from "@/lib/purple-curtain";
import { textZoom } from "@/lib/text-zoom";
import { TRIAL_COPY } from "@/lib/trial-copy";
import { TrialPhone } from "./trial-phone";
import { CheckLine, TrialReminder } from "./trial-reminder";
import "./trial.css";

/** How far the second screen still is as it slides in, in widths of the
 *  screen, frame by frame at 30 fps (the chosen design). */
const SLIDE = [1, 0.8, 0.68, 0.48, 0.28, 0.178, 0.125, 0.089, 0.064, 0.046, 0.031, 0.02, 0.013, 0.008, 0.005, 0.003, 0];

/** The first screen: try it free. */
function TrialIntro({ covered, still, onNext }: { covered: boolean; still: boolean; onNext: () => void }) {
  const { locale } = useLocale();
  const c = TRIAL_COPY[locale];
  const headline = useRef<HTMLHeadingElement>(null);
  // Each of its two lines stays whole: a longer one makes the letter smaller.
  useLayoutEffect(() => {
    const h1 = headline.current!;
    const fit = () => {
      h1.style.removeProperty("--fit");
      const widest = Math.max(...[...h1.querySelectorAll<HTMLElement>(".nw")].map((line) => line.offsetWidth));
      if (widest > h1.clientWidth) h1.style.setProperty("--fit", String((h1.clientWidth / widest) * 0.99));
    };
    fit();
    document.fonts.addEventListener("loadingdone", fit);
    window.addEventListener("resize", fit);
    return () => {
      document.fonts.removeEventListener("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, [c]);
  return (
    <main>
      <h1 ref={headline}>
        <span className="nw">{c.introTitle[0]}</span>
        <br />
        <span className="nw">
          <span className="mark eloq-mark" aria-hidden="true" />
          {c.introTitle[1]}
        </span>
      </h1>
      <TrialPhone covered={covered} still={still} />
      <CheckLine text={c.noPayment} />
      <button type="button" className="sigue" onClick={onNext}>
        {c.introButton}
      </button>
    </main>
  );
}

/**
 * /trial: two screens between the first questions and the prices, for whoever
 * can still try Eloq free, so they know nothing is paid until the trial ends.
 * With ?screen=2, the second one (back from the prices). Opened any other way,
 * or without a trial on offer, it goes to the prices. Only in light.
 */
export function TrialFlow() {
  const { locale } = useLocale();
  const c = TRIAL_COPY[locale];
  const router = useRouter();
  const premium = usePremium();
  // Read once: this only exists in the browser (AppOnly).
  const [allowed] = useState(() => offersTrial(lastStoreProducts()));
  const [screen, setScreen] = useState(() => (new URLSearchParams(window.location.search).get("screen") === "2" ? 2 : 1));
  const [sliding, setSliding] = useState(false);
  const [zoom] = useState(textZoom);
  const first = useRef<HTMLDivElement>(null);
  const second = useRef<HTMLDivElement>(null);

  useLightScreen();
  useScreen(allowed && !premium.isPremium ? (screen === 1 ? "trial_intro" : "trial_reminder") : null);

  // From the first questions it comes up from behind the purple; the phone
  // waits for it to be gone.
  const [covered, setCovered] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => void openCurtain().then(() => setCovered(false)), 120);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (premium.isPremium) router.replace("/home");
    else if (!allowed) router.replace(`/premium${window.location.search}`);
  }, [allowed, premium.isPremium, router]);

  // The second screen slides in over the first, which moves a little away.
  useLayoutEffect(() => {
    if (!sliding) return;
    const above = second.current!;
    const below = first.current!;
    let frame = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const i = (Math.max(0, now - t0) / 1000) * 30;
      const a = Math.min(Math.floor(i), SLIDE.length - 1);
      const b = Math.min(a + 1, SLIDE.length - 1);
      const left = SLIDE[a] + (SLIDE[b] - SLIDE[a]) * (i - Math.floor(i));
      if (i >= SLIDE.length - 1) return setSliding(false);
      above.style.transform = `translateX(${left * window.innerWidth}px)`;
      above.style.boxShadow = "0 0 28px rgba(0,0,0,.12)";
      below.style.transform = `translateX(${-0.3 * (1 - left) * window.innerWidth}px)`;
      below.style.filter = `brightness(${1 - 0.07 * (1 - left)})`;
      frame = requestAnimationFrame(step);
    };
    step(t0);
    return () => {
      cancelAnimationFrame(frame);
      above.style.transform = above.style.boxShadow = "";
      below.style.transform = below.style.filter = "";
    };
  }, [sliding]);

  function showSecond() {
    setSliding(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setScreen(2);
  }
  function showFirst() {
    setSliding(false);
    setScreen(1);
  }
  function toPrices() {
    const query = new URLSearchParams(window.location.search);
    query.delete("screen");
    router.replace(`/premium?${query}`);
  }
  // Android's own "back": as the arrow. On the first screen, nothing.
  useAndroidBack(showFirst);

  if (!allowed || premium.isPremium) return null;

  return (
    <div className="trial fixed inset-0 z-40 overflow-hidden bg-background text-foreground" style={{ "--zoom": zoom } as CSSProperties}>
      {(screen === 1 || sliding) && (
        <div ref={first} inert={screen === 2} className="absolute inset-0 bg-background">
          <TrialIntro covered={covered} still={screen === 2} onNext={showSecond} />
        </div>
      )}
      {screen === 2 && (
        // Nothing answers while it slides: the second tap of a double one.
        <div ref={second} inert={sliding} className="absolute inset-0 bg-background">
          <TrialReminder
            text={{ back: c.back, title: c.reminderTitle, note: c.reminderNote, noPayment: c.noPayment, button: c.reminderButton }}
            onBack={showFirst}
            onNext={toPrices}
          />
        </div>
      )}
    </div>
  );
}
