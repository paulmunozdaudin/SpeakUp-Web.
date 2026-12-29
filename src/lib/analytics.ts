"use client";

/**
 * Google Analytics (Firebase): what the founders need to decide with — where
 * people come from, where they leave and what they come back for. In the
 * apps it goes through Firebase's native SDK (plugin FirebaseAnalytics, app
 * 1.1+), which also counts installs and, on Android, reads the campaign of
 * the Google Play link (utm_source, utm_medium, utm_campaign) by itself; on
 * the website, through the web SDK.
 *
 * In the apps nothing goes to Google's ads, not even after a yes: the
 * question only asks about seeing how the app is used, and on iPhone Eloq
 * tells Apple that it does not track.
 *
 * Nothing is loaded, stored or sent until the person says yes (EU rules):
 * in the apps, two equal buttons over the first screen they open
 * (components/analytics/measure-sheet); on the website, a note
 * (components/legal/analytics-consent). Events never carry the name, the e-mail, the account id or anything the person says or writes: only the
 * fixed values below.
 *
 * Measuring never gets in the way: every call returns at once, the work
 * happens afterwards in order, and whatever fails is dropped.
 */

import { Capacitor } from "@capacitor/core";
import type { Analytics } from "firebase/analytics";
import { getFirebaseApp } from "@/lib/firebase/client";
import { firebaseConfig } from "@/lib/firebase/config";
import { isNativeApp } from "@/lib/native";
import type { Age, Brake, Gender, Goal, HeardFrom, Profile, Rhythm } from "@/lib/onboarding";
import type { PlanId } from "@/lib/plans";
import { isInformativeWeb } from "@/lib/web-mode";
import type { ChallengeType } from "@/types";

type None = Record<string, never>;

export type SignInMethod = "google" | "apple" | "email";

export interface PracticeKind {
  /** challenge, look_at_me ("Mírame"), presentation, startup_pitch… */
  practice_type: string;
  challenge_type?: ChallengeType;
}

/** Every event and what it carries. Google's own names where there is one:
 *  login, sign_up, share, level_up, begin_checkout (and screen_view). */
export interface AnalyticsEvents {
  /** Starts the first questions (apps). */
  onboarding_start: None;
  /** Sees a screen of the first questions (components/onboarding/steps): once
   *  each, however many times they go back or reopen the app. */
  onboarding_step: { step_number: number; step_name: string; form: string };
  /** Goes on from a screen, the first time: `step` is its place and its name
   *  ("07 brakes"), `step_seconds` the time it was in front of them. */
  onboarding_step_done: { step: string; step_name: string; step_seconds: number; form: string };
  /** What they answered: one for each option marked. Never the name, "under
   *  18" or "I'd rather not say" (components/onboarding/measuring). */
  onboarding_answer: { question: string; answer: string; form: string };
  /** Reached the end of the first questions. */
  onboarding_complete: { questions: "answered"; form_seconds: number; form_time: string; form: string };
  /** Answered the phone's question about the microphone, the camera or the
   *  notifications. */
  permission_result: { permission: Permission; result: "granted" | "denied" };
  /** Sees the Premium screen without having Premium. */
  paywall_view: { from: string };
  /** Taps a plan in the list. */
  plan_select: { plan: PlanId };
  /** Taps the button to pay (or to start the free trial). */
  begin_checkout: { plan: PlanId };
  purchase_cancel: { plan: PlanId };
  purchase_fail: { plan: PlanId; reason: string };
  /** Starts the free trial of a plan. */
  trial_start: { plan: string };
  /** Buys a plan without a free trial. */
  subscription_start: { plan: string };
  restore_purchases: { result: "found" | "not_found" };
  /** Creates an account. */
  sign_up: { method: SignInMethod };
  /** Signs in to an account that already existed. */
  login: { method: SignInMethod };
  practice_start: PracticeKind;
  practice_complete: PracticeKind & { duration_range: string; score_range: string; first_practice: "yes" | "no" };
  /** The very first practice the person finishes. */
  first_practice_complete: PracticeKind;
  /** Left after starting to record. `stage`: where they were. */
  practice_abandon: PracticeKind & { duration_range?: string; stage: PracticeStage };
  level_up: { level: number };
  /** A practice that made the streak longer (from 2 days on). */
  streak_extend: { streak_days: number };
  share: { method: "system"; content_type: "result" | "app" };
  /** The thumb after a practice. Never what they write (components/feedback). */
  practice_feedback: PracticeKind & { vote: "up" | "down" };
  /** The stars for the app, 1 to 5. */
  app_feedback: { stars: number };
  /** Opened the app from one of its reminders. "daily": the one to practise,
   *  also when it only comes on some days of the week. */
  reminder_open: { reminder_type: "daily" | "trial_ending" };
}

export type Permission = "microphone" | "camera" | "notifications";
export type PracticeStage = "recording" | "analysis" | "error" | "interrupted";
export type AnalyticsEvent = keyof AnalyticsEvents;

interface UserProperties {
  /** The main goal chosen in the first questions. */
  goal: Goal;
  heard_from: HeardFrom;
  /** Never sent for under-18s or for who prefers not to say. */
  age_range: Exclude<Age, "under_18" | "prefer_not">;
  gender: Exclude<Gender, "prefer_not">;
  /** The first thing they marked as holding them back. */
  main_brake: Brake;
  /** What their answers about how they speak come to. */
  speaker_profile: Profile;
  rhythm: Rhythm;
  /** "other": Premium that was not bought in a store. */
  plan: "free" | "trial" | PlanId | "other";
  sign_in_method: SignInMethod;
}

/** What the public website (eloq-oral.com in a browser) counts. The rest is
 *  only for the apps — and for preview links and localhost, where the app
 *  is tested in a browser. */
const WEBSITE_EVENTS: AnalyticsEvent[] = [
  "onboarding_start",
  "paywall_view",
  "trial_start",
  "subscription_start",
  "sign_up",
];

const STORAGE_KEY = "eloq-analytics-consent";
/** When they said yes (ms): what was bought before is never counted. */
const SINCE_KEY = "eloq-analytics-since";
export const ANALYTICS_CONSENT_EVENT = "eloq-analytics-consent-change";

export type AnalyticsConsent = "granted" | "denied" | null;

/** Whether there is anything to ask permission for here: the 1.0 apps have
 *  no native plugin, and the website needs its measurement id. */
export function analyticsAvailable(): boolean {
  if (typeof window === "undefined") return false;
  if (isNativeApp()) return Capacitor.isPluginAvailable("FirebaseAnalytics");
  return Boolean(firebaseConfig.measurementId) && getFirebaseApp() !== null;
}

export function getAnalyticsConsent(): AnalyticsConsent {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

/** Measuring is possible here and the person said yes. */
export function isMeasuring(): boolean {
  return analyticsAvailable() && getAnalyticsConsent() === "granted";
}

export function setAnalyticsConsent(granted: boolean): void {
  try {
    if (!granted) window.localStorage.removeItem(SINCE_KEY);
    else if (getAnalyticsConsent() !== "granted") window.localStorage.setItem(SINCE_KEY, String(Date.now()));
    window.localStorage.setItem(STORAGE_KEY, granted ? "granted" : "denied");
  } catch {
    // Storage unavailable: asked again next time.
  }
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
  started = true;
  enqueue(() => apply(granted));
  const events = waiting.splice(0);
  if (!granted) return;
  for (const [name, params] of events) whenAllowed(() => send(name, params));
  properties.forEach((value, key) => whenAllowed(() => sendProperty(key, value)));
  // The screen they said yes on.
  const current = screen;
  if (current) whenAllowed(() => sendScreen(current));
}

/** Since when purchases may be counted; null when they may not. Whoever said
 *  yes before this was kept starts from now. */
export function measuringSince(): number | null {
  if (!isMeasuring()) return null;
  try {
    const kept = Number(window.localStorage.getItem(SINCE_KEY));
    if (kept > 0) return kept;
    const now = Date.now();
    window.localStorage.setItem(SINCE_KEY, String(now));
    return now;
  } catch {
    return null;
  }
}

/** Called once per page load: switches measuring on for someone who
 *  already said yes. */
export function startAnalytics(): void {
  if (started || !isMeasuring()) return;
  started = true;
  // For who said yes before the date was kept: from now on.
  measuringSince();
  enqueue(() => apply(true));
}

/* ── One thing after another, never in the way ───────────────────────── */

let started = false;
let queue: Promise<unknown> = Promise.resolve();

function enqueue(task: () => Promise<void>): void {
  queue = queue.then(task).catch(() => {});
}

/** Queued, and checked again when its turn comes: the person may have
 *  said no in between. */
function whenAllowed(task: () => Promise<void>): void {
  startAnalytics();
  enqueue(async () => {
    if (isMeasuring()) await task();
  });
}

/** Website only: events from before the answer wait in memory, sent on a
 *  yes and dropped on a no. In the apps they are simply not kept. */
const waiting: [AnalyticsEvent, object][] = [];

/** Never throws and never waits: measuring must not get in the way. */
export function logEvent<K extends AnalyticsEvent>(
  name: K,
  ...[params]: AnalyticsEvents[K] extends None ? [] : [AnalyticsEvents[K]]
): void {
  try {
    if (!analyticsAvailable()) return;
    const website = isInformativeWeb();
    if (website && !WEBSITE_EVENTS.includes(name)) return;
    const consent = getAnalyticsConsent();
    if (consent === "granted") whenAllowed(() => send(name, params ?? {}));
    else if (consent === null && website && waiting.length < 20) waiting.push([name, params ?? {}]);
  } catch {
    // Not counted.
  }
}

/** iPhone only: Firebase reads this App Store transaction itself and sends
 *  it with its amount (in_app_purchase). */
export function logAppleTransaction(transactionId: string): void {
  whenAllowed(async () => {
    const { FirebaseAnalytics } = await import("@capacitor-firebase/analytics");
    await FirebaseAnalytics.logTransaction({ transactionId });
  });
}

let screen: string | null = null;

/** The screen being seen (a fixed name, never an address): Google works out
 *  from it the time spent on each one. */
export function logScreen(name: string): void {
  if (name === screen) return;
  screen = name;
  if (isMeasuring() && !isInformativeWeb()) whenAllowed(() => sendScreen(name));
}

const properties = new Map<keyof UserProperties, string | null>();

/** Something about the person that goes with everything they do. */
export function setUserProperty<K extends keyof UserProperties>(key: K, value: UserProperties[K] | null): void {
  if (isInformativeWeb() || properties.get(key) === value) return;
  properties.set(key, value);
  if (isMeasuring()) whenAllowed(() => sendProperty(key, value));
}

/** The answer to the phone's permission question. Asked for on every
 *  recording, so only the first answer and any change count. */
export function logPermission(permission: Permission, granted: boolean): void {
  if (!isMeasuring()) return;
  const result = granted ? "granted" : "denied";
  try {
    const key = `eloq-permission-${permission}`;
    if (window.localStorage.getItem(key) === result) return;
    window.localStorage.setItem(key, result);
  } catch {
    // No storage: counted each time.
  }
  logEvent("permission_result", { permission, result });
}

const AFTER_RELOAD_KEY = "eloq-reminder-open";

/** For a reminder that opens another page right away: the page about to
 *  close can't send it, so the next one does (sendKeptReminder). */
export function keepReminderOpen(type: AnalyticsEvents["reminder_open"]["reminder_type"]): void {
  if (!isMeasuring()) return;
  try {
    window.sessionStorage.setItem(AFTER_RELOAD_KEY, type);
  } catch {
    // Not counted.
  }
}

export function sendKeptReminder(): void {
  try {
    const type = window.sessionStorage.getItem(AFTER_RELOAD_KEY);
    window.sessionStorage.removeItem(AFTER_RELOAD_KEY);
    if (type) logEvent("reminder_open", { reminder_type: type as AnalyticsEvents["reminder_open"]["reminder_type"] });
  } catch {
    // Not counted.
  }
}

/* ── The two SDKs ────────────────────────────────────────────────────── */

let web: Promise<Analytics> | null = null;
function webAnalytics(): Promise<Analytics> {
  web ??= import("firebase/analytics").then(({ initializeAnalytics, setConsent }) => {
    // The website's note asks about ads too: counting visits and which ads
    // work, never personalized ads.
    const ads = isInformativeWeb() ? "granted" : "denied";
    setConsent({
      analytics_storage: "granted",
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: "denied",
    });
    return initializeAnalytics(getFirebaseApp()!);
  });
  return web;
}

async function apply(granted: boolean): Promise<void> {
  if (!isNativeApp()) {
    if (granted) {
      const { setAnalyticsCollectionEnabled } = await import("firebase/analytics");
      setAnalyticsCollectionEnabled(await webAnalytics(), true);
    } else if (web) {
      const { setAnalyticsCollectionEnabled } = await import("firebase/analytics");
      setAnalyticsCollectionEnabled(await web, false);
    }
    return;
  }
  const { FirebaseAnalytics, ConsentStatus, ConsentType } = await import("@capacitor-firebase/analytics");
  await FirebaseAnalytics.setConsent({
    type: ConsentType.AnalyticsStorage,
    status: granted ? ConsentStatus.Granted : ConsentStatus.Denied,
  });
  for (const type of [ConsentType.AdStorage, ConsentType.AdUserData, ConsentType.AdPersonalization]) {
    await FirebaseAnalytics.setConsent({ type, status: ConsentStatus.Denied });
  }
  // Off in Info.plist and the Android manifest until this.
  await FirebaseAnalytics.setEnabled({ enabled: granted });
}

async function send(name: AnalyticsEvent, params: object): Promise<void> {
  if (isNativeApp()) {
    const { FirebaseAnalytics } = await import("@capacitor-firebase/analytics");
    await FirebaseAnalytics.logEvent({ name, params: { ...params } });
    return;
  }
  const { logEvent: logWebEvent } = await import("firebase/analytics");
  logWebEvent(await webAnalytics(), name as string, { ...params });
}

async function sendScreen(name: string): Promise<void> {
  if (isNativeApp()) {
    const { FirebaseAnalytics } = await import("@capacitor-firebase/analytics");
    // Sent as Google's screen_view.
    await FirebaseAnalytics.setCurrentScreen({ screenName: name, screenClassOverride: name });
    return;
  }
  const { logEvent: logWebEvent } = await import("firebase/analytics");
  logWebEvent(await webAnalytics(), "screen_view", { firebase_screen: name, firebase_screen_class: name });
}

async function sendProperty(key: string, value: string | null): Promise<void> {
  if (isNativeApp()) {
    const { FirebaseAnalytics } = await import("@capacitor-firebase/analytics");
    await FirebaseAnalytics.setUserProperty({ key, value });
    return;
  }
  const { setUserProperties } = await import("firebase/analytics");
  setUserProperties(await webAnalytics(), { [key]: value });
}
