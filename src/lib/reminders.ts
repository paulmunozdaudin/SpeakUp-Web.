"use client";

/**
 * Practice reminder for the native app: repeating LOCAL notifications
 * scheduled on the device itself, so they need no push server or Apple push
 * certificates. Every day, or only on some days of the week. The setting
 * lives in localStorage (it's a per-device preference, like the notification
 * permission itself).
 *
 * Someone without Premium only gets the first three; when they subscribe,
 * keepReminding turns them into the repeating ones.
 */

import { logPermission, type AnalyticsEvents } from "@/lib/analytics";
import { isNativeApp } from "@/lib/native";
import type { Rhythm } from "@/lib/onboarding";

const STORAGE_KEY = "eloq-reminder";

/** The days of each rhythm as the plugin counts them: 1 is Sunday. */
const WEEKDAYS: Record<Rhythm, number[]> = {
  daily: [1, 2, 3, 4, 5, 6, 7],
  five: [2, 3, 4, 5, 6],
  three: [2, 4, 6],
};

const DAILY_ID = 1001;
/** One per day of the week: 1011 (Sunday) to 1017 (Saturday). */
const weekdayId = (weekday: number) => 1010 + weekday;
/** The only ones someone without Premium gets. */
const FIRST_IDS = [1021, 1022, 1023];
const PRACTICE_IDS = [DAILY_ID, ...WEEKDAYS.daily.map(weekdayId), ...FIRST_IDS];

/** Android: a few minutes late is fine. Asking for the exact minute, the
 *  plugin opens the phone's "Alarms & reminders" settings. */
const INEXACT = { isExactNotification: false };

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  days: Rhythm;
}

interface StoredReminder extends ReminderSettings {
  /** Without Premium: when the last of the first three comes (ms). */
  until?: number;
}

export interface ReminderText {
  title: string;
  body: string;
}

export const DEFAULT_REMINDER: ReminderSettings = { enabled: false, hour: 19, minute: 0, days: "daily" };

function readStored(): StoredReminder {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_REMINDER, ...JSON.parse(raw) } : DEFAULT_REMINDER;
  } catch {
    return DEFAULT_REMINDER;
  }
}

/** The setting as Settings shows it: once the first three have come, off. */
export function readReminder(): ReminderSettings {
  const { until, ...settings } = readStored();
  return { ...settings, enabled: settings.enabled && (until === undefined || Date.now() < until) };
}

function writeReminder(settings: StoredReminder) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable — the schedule on the device still applies.
  }
}

/** The next three times it is one of those days at that hour. */
function firstThree(hour: number, minute: number, days: Rhythm): Date[] {
  const now = new Date();
  const times: Date[] = [];
  for (let ahead = 0; times.length < FIRST_IDS.length; ahead++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, hour, minute);
    if (at > now && WEEKDAYS[days].includes(at.getDay() + 1)) times.push(at);
  }
  return times;
}

/** Replaces whatever was scheduled before. */
async function schedule(settings: ReminderSettings, premium: boolean, text: ReminderText): Promise<void> {
  const { hour, minute, days } = settings;
  const first = premium ? [] : firstThree(hour, minute, days);
  const times = !premium
    ? first.map((at, index) => ({ id: FIRST_IDS[index], schedule: { at, allowWhileIdle: true } }))
    : days === "daily"
      ? [{ id: DAILY_ID, schedule: { on: { hour, minute }, allowWhileIdle: true } }]
      : WEEKDAYS[days].map((weekday) => ({
          id: weekdayId(weekday),
          schedule: { on: { weekday, hour, minute }, allowWhileIdle: true },
        }));

  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.cancel({ notifications: PRACTICE_IDS.map((id) => ({ id })) });
  await LocalNotifications.schedule({
    notifications: times.map((time) => ({ ...time, ...text, ...INEXACT, extra: { path: "/challenges" } })),
  });
  writeReminder({ ...settings, enabled: true, ...(premium ? {} : { until: first[first.length - 1].getTime() }) });
}

/** Asks for permission if needed and schedules (or reschedules) the
 *  reminder. Returns false when notifications aren't allowed. */
export async function enableReminder(
  { hour, minute, days }: Omit<ReminderSettings, "enabled">,
  premium: boolean,
  text: ReminderText,
): Promise<boolean> {
  if (!isNativeApp()) return false;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const granted = (await LocalNotifications.requestPermissions()).display === "granted";
  logPermission("notifications", granted);
  if (!granted) return false;
  await schedule({ enabled: true, hour, minute, days }, premium, text);
  return true;
}

/** They have Premium now: the first three become the repeating ones, even
 *  if they had already come. */
export async function keepReminding(text: ReminderText): Promise<void> {
  const { until, ...settings } = readStored();
  if (!isNativeApp() || !settings.enabled || until === undefined) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
    await schedule(settings, true, text);
  } catch {
    // Tried again the next time the app opens.
  }
}

export async function disableReminder(): Promise<void> {
  const { hour, minute, days } = readStored();
  writeReminder({ enabled: false, hour, minute, days });
  if (!isNativeApp()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.cancel({ notifications: PRACTICE_IDS.map((id) => ({ id })) });
}

export function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

const TRIAL_NOTIFICATION_ID = 1002;

/** After starting a free trial: one notification the day before it turns
 *  into a paid plan (26 h before, so there is still time to cancel). Best
 *  effort: nothing happens if notifications aren't allowed. */
export async function scheduleTrialReminder(trialDays: number, text: ReminderText): Promise<void> {
  if (!isNativeApp() || trialDays < 2) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const permission = await LocalNotifications.requestPermissions();
    if (permission.display !== "granted") return;
    const at = new Date(Date.now() + trialDays * 86_400_000 - 26 * 3_600_000);
    await LocalNotifications.cancel({ notifications: [{ id: TRIAL_NOTIFICATION_ID }] });
    await LocalNotifications.schedule({
      notifications: [{ id: TRIAL_NOTIFICATION_ID, title: text.title, body: text.body, schedule: { at, allowWhileIdle: true }, ...INEXACT }],
    });
  } catch {
    // Not available in this build: the trial simply goes on without it.
  }
}

/** Which of the reminders above a tapped notification was. */
export function reminderType(id: number): AnalyticsEvents["reminder_open"]["reminder_type"] | null {
  if (PRACTICE_IDS.includes(id)) return "daily";
  if (id === TRIAL_NOTIFICATION_ID) return "trial_ending";
  return null;
}
