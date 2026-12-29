"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Star, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { logEvent } from "@/lib/analytics";
import { sendFeedback, type AskedPractice, type Feedback } from "@/lib/feedback";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticTap } from "@/lib/native";
import { practiceKind } from "@/lib/practice-tracking";
import { cn } from "@/utils/cn";

const THANKS_MS = 2000;

/** For every button here: the box keeps the focus and the keyboard stays,
 *  so nothing moves away in the middle of a tap. */
const keepFocus = (event: React.PointerEvent) => event.preventDefault();

type Vote = Feedback["vote"];

/** The part of the screen really in view. Not always the whole page: the
 *  keyboard covers some of it on iPhone, and a screen wider than the phone
 *  (very large letters) makes the page, and what is "fixed" to its bottom,
 *  bigger than what is seen. */
function useVisibleArea() {
  const [area, setArea] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const measure = () =>
      setArea({ left: viewport.offsetLeft, top: viewport.offsetTop, width: viewport.width, height: viewport.height });
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, []);

  return area;
}

/** The question as a sheet from the bottom: thumbs after a practice, stars
 *  for the app. The vote is saved as soon as it is tapped; the box to write
 *  more and "Send" come out then. */
export function FeedbackSheet({
  type,
  practice,
  onClose,
}: {
  type: Feedback["type"];
  practice?: AskedPractice;
  onClose: () => void;
}) {
  const f = useDict().feedback;
  const { locale } = useLocale();
  const [vote, setVote] = useState<Vote | null>(null);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [sent, setSent] = useState(false);
  const [first] = useState(() => ({ id: crypto.randomUUID(), createdAt: new Date().toISOString() }));
  const field = useRef<HTMLTextAreaElement>(null);
  const area = useVisibleArea();

  // The same names and values as the practice events.
  const [kind] = useState(() => practice && practiceKind(practice.mode, practice.challengeType));

  // Analytics: once per window, with the vote it ends with, never the text.
  const counted = useRef<Vote | null>(null);
  useEffect(() => {
    let done = false;
    const count = () => {
      const value = counted.current;
      if (done || value === null) return;
      done = true;
      if (typeof value === "number") logEvent("app_feedback", { stars: value });
      else if (kind) logEvent("practice_feedback", { vote: value, ...kind });
    };
    const leaving = () => document.visibilityState === "hidden" && count();
    document.addEventListener("visibilitychange", leaving);
    return () => {
      document.removeEventListener("visibilitychange", leaving);
      count();
    };
  }, [kind]);

  // As tall as what is written.
  useEffect(() => {
    const box = field.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
  }, [text, typing]);

  useEffect(() => {
    if (!sent) return;
    const timer = window.setTimeout(onClose, THANKS_MS);
    return () => window.clearTimeout(timer);
  }, [sent, onClose]);

  function save(value: Vote, written?: string) {
    sendFeedback({ ...first, type, ...practice, locale, vote: value, text: written });
  }

  function choose(value: Vote) {
    void hapticTap();
    setVote(value);
    counted.current = value;
    save(value);
  }

  const option = (selected: boolean) =>
    cn(
      "flex cursor-pointer items-center justify-center rounded-2xl active:opacity-80",
      typing ? "h-[52px]" : "h-[72px]",
      selected ? "bg-accent text-white" : "bg-surface-muted",
    );
  const title = type === "app" ? f.appQuestion : f.practiceQuestion;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[65] flex items-end bg-black/50"
      style={area ? { ...area, right: "auto", bottom: "auto" } : undefined}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={sent ? f.thanks : title}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="mx-auto flex max-h-[calc(100%-env(safe-area-inset-top)-24px)] w-full max-w-md flex-col rounded-t-[28px] bg-surface"
      >
        {sent ? (
          <div role="status" className="flex flex-col items-center overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+36px)] pt-7 text-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Check className="h-7 w-7" />
            </span>
            <h2 className="mt-4 max-w-[18em] text-balance text-[21px] font-bold leading-tight tracking-tight">{f.thanks}</h2>
          </div>
        ) : (
          <>
            <div className="flex shrink-0 items-start gap-3 px-5 pt-5">
              <h2 className="flex-1 text-balance text-[21px] font-bold leading-tight tracking-tight">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                onPointerDown={keepFocus}
                aria-label={f.close}
                className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-muted active:opacity-80"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div
              className={cn(
                "min-h-0 overflow-y-auto overscroll-contain px-5",
                typing ? "pt-3" : "pt-4",
                vote === null && "pb-[calc(env(safe-area-inset-bottom)+20px)]",
              )}
            >
              {type === "app" ? (
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const lit = typeof vote === "number" && n <= vote;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => choose(n)}
                        onPointerDown={keepFocus}
                        aria-label={f.stars.replace("{n}", String(n))}
                        aria-pressed={vote === n}
                        className={option(lit)}
                      >
                        <Star className="h-7 w-7" fill={lit ? "currentColor" : "none"} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button type="button" onClick={() => choose("up")} onPointerDown={keepFocus} aria-label={f.liked} aria-pressed={vote === "up"} className={option(vote === "up")}>
                    <ThumbsUp className="h-7 w-7" />
                  </button>
                  <button type="button" onClick={() => choose("down")} onPointerDown={keepFocus} aria-label={f.disliked} aria-pressed={vote === "down"} className={option(vote === "down")}>
                    <ThumbsDown className="h-7 w-7" />
                  </button>
                </div>
              )}
              {vote !== null && (
                <textarea
                  ref={field}
                  rows={1}
                  maxLength={1000}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onFocus={() => setTyping(true)}
                  onBlur={() => setTyping(false)}
                  aria-label={f.more}
                  placeholder={f.more}
                  className={cn(
                    "selectable mt-3 block w-full resize-none rounded-2xl! bg-transparent text-[16px] leading-[1.375] outline-none placeholder:text-muted focus-visible:outline-none!",
                    typing || text ? "border-2 border-accent px-[13px] py-[11px]" : "border border-border px-3.5 py-3",
                    // With the keyboard open, three lines at most.
                    typing ? "max-h-[calc(4.125em+26px)]" : "min-h-24",
                  )}
                />
              )}
            </div>
            {vote !== null && (
              <div className="shrink-0 px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-3">
                <button
                  type="button"
                  onPointerDown={keepFocus}
                  onClick={() => {
                    void hapticTap();
                    save(vote, text.trim() || undefined);
                    setSent(true);
                  }}
                  className="flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-2xl bg-accent text-[16px] font-semibold text-white active:opacity-80"
                >
                  {f.send}
                </button>
              </div>
            )}
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
