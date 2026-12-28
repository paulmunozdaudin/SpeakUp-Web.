"use client";

import { useEffect, useRef } from "react";

/* The bell of the chosen design, measured on Cal AI's video at 30 fps: it
   swings and its "1" pops up, in a loop of 4 seconds. */
const ANGLES = [-0.2,-0.8,-2.3,-4.4,-7.1,-10.1,-13.1,-15.5,-16.8,-17.1,-16,-14.3,-12.3,-9.5,-5.9,-1.3,4.5,11.5,17.3,22.1,23.8,22.6,19.1,13.5,7.9,-0.1,-8.8,-14.1,-16.4,-16.9,-16.4,-14.8,-11.7,-7.7,-3.3,0,2.1,4.6,6.7,7.5,7.8,7.8,7.1,5.3,2.5,0,-1.6,-3.7,-6.2,-7.9,-8.8,-8.8,-8,-7.1,-6.2,-4.6,-2.5,-0.4,1.4,2.8,3.5,3.7,3.6,3.1,2.5,2.2,2.2,0.7,-2.5,-4.8,-5.6,-6,-6.2,-6.1,-5.4,-4.3,-2.9,-1.4,0.1,1.1,1.7,2.4,3,3.2,3.1,2.7,2.3,1.7,1.2,0.8,0.3,-0.3,-0.8,-1.2,-1.4,-1.4,-1.3,-1.1,-1,-0.8,-0.6,-0.3,0,0.3,0.5,0.6,0.6,0.6,0.6,0.5,0.4,0.3,0.2,0.2,0.1,0.1,0,0,0,0];
const ONE = [0,0,0.15,0.33,0.53,0.73,0.93,1.05,1.1,1.09,1.06,1.02,1.02,0.97,0.97,0.92,0.92,0.9,0.9,0.94,0.94,0.99,0.99,1.04,1.04,1.05,1.04,1.03,1.02,1,1,0.99,0.98,0.97,0.97,0.98,0.98,0.99,1.01,1.01,1.02,1.02,1.02,1.01,1.01,1,1,1,1,0.99,0.99,1,1,1,1,1,1,1.01,1.01,1.01,1.01,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1];

/** The value between two frames, going round. */
function at(values: number[], frame: number): number {
  const a = Math.floor(frame);
  const x = values[a % values.length];
  return x + (values[(a + 1) % values.length] - x) * (frame - a);
}

export interface ReminderScreenText {
  back: string;
  title: string;
  note: string;
  noPayment: string;
  button: string;
}

export function CheckLine({ text }: { text: string }) {
  return (
    <p className="no">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" />
      </svg>
      <span>{text}</span>
    </p>
  );
}

/** The second screen: we will remind you before the trial ends. With reduced
 *  motion the bell stays still. */
export function TrialReminder({ text, onBack, onNext }: { text: ReminderScreenText; onBack: () => void; onNext: () => void }) {
  const main = useRef<HTMLElement>(null);
  const sub = useRef<HTMLParagraphElement>(null);
  const bell = useRef<SVGSVGElement>(null);
  const body = useRef<SVGGElement>(null);
  const one = useRef<SVGGElement>(null);
  const figure = useRef<SVGPathElement>(null);

  useEffect(() => {
    /* Where and how wide Cal AI's bell is (38.3 % from the top, 35.4 % of
       the width); if it doesn't fit, smaller. */
    const place = () => {
      const line = main.current!.querySelector<HTMLElement>(".no")!;
      const W = Math.min(window.innerWidth, 448);
      const from = sub.current!.offsetTop + sub.current!.offsetHeight + 12;
      const to = line.offsetTop - 12;
      let width = (W * 139) / 393;
      const height = Math.max(0, Math.min((width * 445) / 417, to - from));
      width = (height * 417) / 445;
      const style = bell.current!.style;
      style.width = `${width}px`;
      style.height = `${height}px`;
      style.marginLeft = `${(-width * 187.5) / 417}px`;
      style.top = `${Math.max(from, Math.min((window.innerHeight * 326) / 852, to - height))}px`;
    };
    /** `seconds` since the swinging starts; null: still. */
    const swing = (seconds: number | null) => {
      const frame = seconds === null ? 0 : (seconds % 4) * 30;
      const angle = seconds === null ? 0 : at(ANGLES, frame);
      const size = seconds === null ? 1 : at(ONE, frame);
      body.current!.setAttribute("transform", `rotate(${angle} 189 30)`);
      one.current!.setAttribute("transform", `translate(324 110) scale(${size}) translate(-324 -110)`);
      figure.current!.setAttribute("transform", `rotate(${angle} 324 110)`);
    };

    let frame = 0;
    let gone = false;
    const observer = new ResizeObserver(() => requestAnimationFrame(place));
    void document.fonts.ready.then(() => {
      if (gone) return;
      place();
      observer.observe(main.current!);
      observer.observe(sub.current!);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return swing(null);
      const t0 = performance.now();
      const step = (now: number) => {
        // In the video it is already 0.33 s into the swing.
        swing(Math.max(0, now - t0) / 1000 + 0.333);
        frame = requestAnimationFrame(step);
      };
      step(t0);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <main ref={main} className="recordatorio">
      <button type="button" className="atras" aria-label={text.back} onClick={onBack}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 12H4M11 5l-7 7 7 7" />
        </svg>
      </button>
      <h1>{text.title}</h1>
      <p ref={sub} className="sub">{text.note}</p>
      <div className="hueco" />
      <svg ref={bell} className="campana" viewBox="0 0 417 445" aria-hidden="true">
        <g ref={body} fill="#e0e7ff">
          <path d="M156 58V31.5a31.5 31.5 0 0 1 63 0V47C282 61 324 116 324 182V298L372 337Q379 343 379 353C379 364 370 372 358 372H22C10 372 1 364 1 353Q1 344 8 338L51 298V182C51 116 93 61 156 47Z" />
          <path d="M148 394H247A49.5 50 0 0 1 148 394Z" />
        </g>
        <g ref={one}>
          <circle cx="324" cy="110" r="93" fill="var(--danger)" />
          <path ref={figure} fill="#fff" d="M323 68h14v86h-15V88h-21V77c13 0 20-3 22-9Z" />
        </g>
      </svg>
      <CheckLine text={text.noPayment} />
      <button type="button" className="sigue continuar" onClick={onNext}>
        {text.button}
      </button>
    </main>
  );
}
