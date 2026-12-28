"use client";

import { useEffect, useMemo, useRef } from "react";
import { useDict, useLocale } from "@/lib/i18n";
import { TRIAL_COPY } from "@/lib/trial-copy";
import { phoneMarkup } from "./phone-markup";

/* ── Movement of the chosen design, measured on Cal AI's video frame by
   frame. Units: seconds, and the width of the screen for what moves. ── */
const table = (steps: number[], v: number) => {
  const x = Math.max(0, Math.min(1, v)) * (steps.length - 1);
  const i = Math.min(steps.length - 2, Math.floor(x));
  return steps[i] + (steps[i + 1] - steps[i]) * (x - i);
};
/** Leaving down to the left, turning 7 degrees. */
const LEAVES = [0, 0.02, 0.08, 0.15, 0.26, 0.36, 0.48, 0.58, 0.72, 0.8, 0.93, 1];
/** Coming from below on the right, slowing down, and straightening up. */
const COMES = [0, 0.11, 0.2, 0.29, 0.38, 0.49, 0.6, 0.67, 0.75, 0.81, 0.87, 0.92, 0.96, 0.99, 1];
const MOVE = 0.55;

/** One turn: in from the right (already recording from 0:00), result, down
 *  to the end and out to the left, in a loop. */
const T = { goal: 2.0, full: 2.8, next: 3.0, score: 3.25, tap: 4.65, detail: 5.2, leave: 10.0, turn: 10.0 + 0.48 };

const between = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const slows = (p: number) => 1 - Math.pow(1 - p, 3);

/** As with a finger: each swipe speeds up at once and slows down with
 *  inertia, and the next one comes before it stops: the screen only stands
 *  still at the end. [starts, where it gets to (null: the end), speed it
 *  gets there with]. */
const SWIPES: [number, number | null, number][] = [[5.3, 618, 60], [6.45, 1150, 140], [7.45, 1725, 120], [8.55, null, 0]];
const STOPS = 9.75;

function scrolled(t: number, end: number): number {
  let y = 0;
  let v = 0; // where it is and how fast it goes as each swipe starts
  for (let i = 0; i < SWIPES.length; i++) {
    const [start, goal, arrive] = SWIPES[i];
    const lasts = (SWIPES[i + 1] ? SWIPES[i + 1][0] : STOPS) - start;
    const rise = 0.1;
    const d = (goal ?? end) - y;
    const u = t - start;
    if (u <= 0) return y;
    const tail = (p: number) => (arrive ? (lasts - rise) / Math.log(p / arrive) : 0); // braking constant
    const covers = (p: number) => (rise * (v + p)) / 2 + (arrive ? tail(p) * (p - arrive) : (p * (lasts - rise)) / 4);
    // The top speed that covers exactly that distance.
    let min = arrive + 1;
    let max = 20000;
    for (let n = 0; n < 40; n++) {
      const m = (min + max) / 2;
      if (covers(m) < d) min = m;
      else max = m;
    }
    const p = min;
    if (u < lasts) {
      if (u < rise) return y + v * u + ((p - v) * u * u) / (2 * rise);
      const x = u - rise;
      const base = y + (rise * (v + p)) / 2;
      return base + (arrive ? tail(p) * p * (1 - Math.exp(-x / tail(p))) : ((p * (lasts - rise)) / 4) * (1 - Math.pow(1 - x / (lasts - rise), 4)));
    }
    y += d;
    v = arrive;
  }
  return y;
}

/** Heights of the bars of the voice. */
const VOICE = [14, 21, 26, 29, 31, 29, 26, 21, 14];

/** The words drawn in the phone are part of a picture: they must not grow
 *  with the letter size of the phone (Android). Whether this one grows them is
 *  measured, against a canvas, which never does; only then are they made
 *  smaller by as much. */
function keepLetterSize(root: HTMLElement) {
  const svg = root.querySelector("svg")!;
  const probe = document.createElementNS("http://www.w3.org/2000/svg", "text");
  probe.setAttribute("font-size", "100");
  probe.textContent = "Grabando 0123456789";
  svg.appendChild(probe);
  const context = document.createElement("canvas").getContext("2d");
  if (context) context.font = `100px ${getComputedStyle(probe).fontFamily}`;
  const drawn = context?.measureText(probe.textContent).width;
  const grown = drawn ? probe.getComputedTextLength() / drawn : 1;
  probe.remove();
  // Anything far from a real letter size is a bad measure: left as it is.
  if (Math.abs(grown - 1) < 0.05 || grown < 0.5 || grown > 2.5) return;
  root.querySelectorAll<SVGElement>("svg [font-size]").forEach((words) => {
    words.dataset.size ??= words.getAttribute("font-size")!;
    words.setAttribute("font-size", String(Number(words.dataset.size) / grown));
  });
}

/** The pills of the recording screen are drawn for the Spanish words: in the
 *  other languages, around theirs. */
function fitPills(root: HTMLElement) {
  const names = [...root.querySelectorAll<SVGTextElement>(".nfase")];
  const widths = names.map((name) => name.getComputedTextLength() + 30);
  let x = 310 - (widths.reduce((all, w) => all + w, 0) + 12 * (widths.length - 1)) / 2;
  root.querySelectorAll(".fase").forEach((pill, i) => {
    pill.setAttribute("x", String(x));
    pill.setAttribute("width", String(widths[i]));
    names[i].setAttribute("x", String(x + widths[i] / 2));
    x += widths[i] + 12;
  });
  const [pill, dot, word] = [...root.querySelector('[data-part="pildora"]')!.children] as [SVGRectElement, SVGCircleElement, SVGTextElement];
  const width = word.getComputedTextLength() + 60;
  pill.setAttribute("width", String(width));
  pill.setAttribute("x", String(310 - width / 2));
  dot.setAttribute("cx", String(310 - width / 2 + 26));
  word.setAttribute("x", "323");
}

/**
 * The phone of the first screen, showing a practice on a loop. `covered`:
 * something is still over it, so it doesn't start (nor show). `still`: it
 * stays as it is (the next screen is covering it). With reduced motion it
 * shows the result, without moving.
 */
export function TrialPhone({ covered, still }: { covered: boolean; still: boolean }) {
  const d = useDict();
  const { locale } = useLocale();
  const hole = useRef<HTMLDivElement>(null);
  const stopped = useRef(still);
  useEffect(() => {
    stopped.current = still;
  }, [still]);
  // The same object between renders, so React leaves what moves as it is.
  const html = useMemo(() => ({ __html: phoneMarkup(d, TRIAL_COPY[locale].demo, locale) }), [d, locale]);

  useEffect(() => {
    if (covered) return;
    const root = hole.current!;
    const part = <E extends Element = HTMLElement>(name: string) => root.querySelector(`[data-part="${name}"]`) as unknown as E;
    const voice = part<SVGGElement>("voz");
    voice.textContent = "";
    const bars = VOICE.map((_, i) => {
      const bar = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      bar.setAttribute("x", String(249 + i * 14.2));
      bar.setAttribute("width", "8.5");
      bar.setAttribute("rx", "2.5");
      voice.appendChild(bar);
      return bar;
    });
    const hints = d.appUi.stageHints.improvise;

    /* Half the width of the screen, as in Cal AI, or less if it doesn't fit. */
    const measure = () => {
      const k = Math.min((Math.min(window.innerWidth, 448) * 0.515) / 660, (root.clientHeight - 16) / 1372);
      part("movil").style.transform = `scale(${k})`;
      return k;
    };

    function paint(time: number) {
      const t = time % T.turn;
      const k = measure();
      const W = Math.min(window.innerWidth, 448) / k; // the screen's width, in the phone's measures

      // The whole phone: always in from the right and out to the left.
      let x = 0;
      let y = 0;
      let turn = 0;
      if (t < MOVE) {
        const q = 1 - table(COMES, t / MOVE);
        x = 0.58 * W * q;
        y = 0.52 * W * q;
        turn = 5 * q;
      }
      if (t >= T.leave) {
        const p = table(LEAVES, (t - T.leave) / MOVE);
        x = -0.76 * W * p;
        y = 0.92 * W * p;
        turn = -7 * p;
      }
      part("cuerpo").style.transform = `translate(${x}px,${y}px) rotate(${turn}deg)`;

      // Recording: the clock runs from the first frame, fast from 0:00 to
      // 1:00, and on to 1:07.
      const s = Math.floor(t < T.goal ? 60 * between(t, 0, T.goal) : 60 + 7 * between(t, T.goal, T.full));
      const past = s >= 60;
      part("reloj").textContent = past ? `1:${String(s - 60).padStart(2, "0")}` : `0:${String(s).padStart(2, "0")}`;
      const ring = part("aro");
      ring.style.visibility = s ? "visible" : "hidden";
      ring.setAttribute("stroke-dasharray", `${Math.min(s, 60)} 60`);
      ring.setAttribute("stroke", past ? "#22c55e" : "#4f46e5");
      part("pildora").setAttribute("visibility", past ? "hidden" : "visible");
      part("meta").setAttribute("visibility", past ? "visible" : "hidden");
      const phase = Math.min(hints.length - 1, Math.floor(s / 20));
      root.querySelectorAll(".fase").forEach((e, i) => e.setAttribute("fill", i === phase ? "#4f46e5" : "#f4f4f5"));
      root.querySelectorAll(".nfase").forEach((e, i) => e.setAttribute("fill", i === phase ? "#fff" : "#71717a"));
      part("consejo").textContent = hints[phase];
      bars.forEach((bar, i) => {
        const h = VOICE[i] * (t < T.full ? 0.75 + 0.45 * Math.sin(time * 17 + i * 2.3) * Math.cos(time * 7 + i) : 1);
        bar.setAttribute("height", String(h));
        bar.setAttribute("y", String(509 - h / 2));
      });

      // On to the result, coming in from the right.
      const p = slows(between(t, T.next, T.score));
      const recording = part("grabando");
      const result = part("resultado");
      recording.style.transform = `translateX(${-186 * p}px)`;
      result.style.transform = `translateX(${620 * (1 - p)}px)`;
      result.style.visibility = p > 0 ? "visible" : "hidden";
      recording.style.visibility = p < 1 ? "visible" : "hidden";
      const n = Math.round(74 * slows(between(t, T.score, T.score + 1)));
      part("nota").textContent = String(n);
      part("nota-aro").setAttribute("stroke-dasharray", `${n} 100`);
      part("nota-aro").style.visibility = n ? "visible" : "hidden";

      // The tap on "See details".
      const see = part("ver");
      const finger = part("dedo");
      const down = ease(between(t, T.tap, T.tap + 0.35));
      const gone = between(t, T.detail - 0.05, T.detail + 0.2);
      finger.style.left = `${see.offsetLeft + see.offsetWidth / 2}px`;
      finger.style.top = `${(see.offsetParent as HTMLElement).offsetTop + see.offsetTop + see.offsetHeight / 2 + 40 * (1 - down)}px`;
      finger.style.opacity = String(t >= T.tap ? between(t, T.tap, T.tap + 0.2) * (1 - gone) : 0);
      const pressed = t >= T.tap + 0.4 && t < T.detail;
      finger.style.transform = `scale(${pressed ? 0.82 : 1})`;
      see.style.transform = `scale(${pressed ? 0.95 : 1})`;
      see.style.background = pressed ? "#dcdce0" : "#f4f4f5";

      // The app goes down in several swipes, from the score to the end.
      const page = part("pag");
      page.style.transform = `translateY(${-scrolled(t, page.offsetHeight - 786)}px)`;
    }

    let frame = 0;
    let gone = false;
    let observer: ResizeObserver | undefined;
    let resized: (() => void) | undefined;
    void document.fonts.ready.then(() => {
      if (gone) return;
      keepLetterSize(root);
      if (locale !== "es") fitPills(root);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        resized = () => paint(4.55);
        resized();
        root.style.visibility = "";
        window.addEventListener("resize", resized);
        observer = new ResizeObserver(resized);
        observer.observe(root);
      } else {
        const t0 = performance.now();
        const step = (now: number) => {
          if (!stopped.current) paint(Math.max(0, now - t0) / 1000);
          frame = requestAnimationFrame(step);
        };
        paint(0);
        root.style.visibility = "";
        frame = requestAnimationFrame(step);
      }
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      if (resized) window.removeEventListener("resize", resized);
    };
  }, [covered, d, locale, html]);

  return <div ref={hole} aria-hidden className="hueco" style={{ visibility: "hidden" }} dangerouslySetInnerHTML={html} />;
}
