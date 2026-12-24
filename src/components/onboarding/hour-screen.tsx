"use client";

import { useState } from "react";
import { usePremium } from "@/hooks/use-premium";
import { useDict, useLocale } from "@/lib/i18n";
import { hapticTap } from "@/lib/native";
import { disableReminder, enableReminder, readReminder } from "@/lib/reminders";
import { cn } from "@/utils/cn";
import type { ScreenProps } from "./steps";
import { MainButton, Mark, Option, Question, rowClass, TextButton } from "./ui";

const HOURS = [
  ["08:00", "morning"],
  ["12:30", "midday"],
  ["18:30", "evening"],
] as const;

/** Whether and when to be reminded. The phone's question about
 *  notifications only comes up with "Turn on reminders", and either answer
 *  leads on. */
export function HourScreen({ answers, update, next }: ScreenProps) {
  const d = useDict();
  const o = d.onboarding;
  const r = d.challenges.reminder;
  const { locale } = useLocale();
  const { isPremium } = usePremium();
  const [busy, setBusy] = useState(false);
  const { hour } = answers;
  const other = hour !== undefined && !HOURS.some(([time]) => time === hour);

  async function turnOn() {
    if (!hour) return;
    setBusy(true);
    const [h, m] = hour.split(":").map(Number);
    try {
      await enableReminder({ hour: h, minute: m, days: answers.rhythm ?? "daily" }, isPremium, {
        title: r.notificationTitle,
        body: r.notificationBody,
      });
    } catch {
      // Without reminders, then: they can be turned on in Settings.
    }
    setBusy(false);
    next();
  }

  function notNow() {
    // Back from the Premium screen, after having turned them on.
    if (readReminder().enabled) void disableReminder();
    next();
  }

  return (
    <Question
      title={o.hour.title}
      subtitle={o.hour.subtitle}
      footer={
        <>
          <MainButton disabled={!hour} loading={busy} onClick={() => void turnOn()}>
            {o.hour.enable}
          </MainButton>
          <TextButton disabled={busy} onClick={notNow}>
            {o.notNow}
          </TextButton>
        </>
      }
    >
      {HOURS.map(([time, name]) => (
        <Option
          key={time}
          label={o.hour[name]}
          selected={hour === time}
          onSelect={() => {
            void hapticTap();
            update({ hour: time });
          }}
        />
      ))}
      {/* The phone's own time picker, opened by tapping anywhere on the row. */}
      <label className={cn(rowClass(other), "relative cursor-pointer focus-within:border-accent")}>
        <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">
          {o.hour.other}
          {other && (
            <span className="text-accent dark:text-[#a5b4fc]">
              {" · "}
              {new Date(`2000-01-01T${hour}`).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}
            </span>
          )}
        </span>
        <Mark selected={other} />
        <input
          type="time"
          aria-label={o.hour.other}
          value={other ? hour : ""}
          onClick={(event) => {
            void hapticTap();
            try {
              event.currentTarget.showPicker();
            } catch {
              // Older phones open it by themselves.
            }
          }}
          onChange={(event) => update({ hour: event.target.value || undefined })}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </Question>
  );
}
