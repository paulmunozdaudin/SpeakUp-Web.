"use client";

/**
 * Google Analytics (Firebase): a handful of events about the path of a new
 * person. In the apps it goes through Firebase's native SDK (plugin
 * FirebaseAnalytics, app 1.1+), which also counts installs, so Google Ads
 * can use them on Android; on the website, through the web SDK.
 *
 * On iPhone nothing goes to Google's ads, not even after a yes: Eloq tells
 * Apple that it does not track, so there is no "allow tracking" prompt.
 *
 * Nothing is loaded, stored or sent until the person says yes (EU rules;
 * see components/legal/analytics-consent). Events from before the answer
 * wait in memory: sent on a yes, dropped on a no. Events never carry the
 * name, the e-mail, the account id or anything the person says.
 */

import { Capacitor } from "@capacitor/core";
import type { Analytics } from "firebase/analytics";
import { getFirebaseApp } from "@/lib/firebase/client";
import { firebaseConfig } from "@/lib/firebase/config";
import { isIosApp, isNativeApp } from "@/lib/native";

export type AnalyticsEvent =
  /** Starts the first questions (apps). */
  | "onboarding_start"
  /** Finished the 10-second recording of the first questions (apps). */
  | "voice_try_recorded"
  /** Sees the Premium screen without having Premium. */
  | "paywall_view"
  /** Starts the free trial of a plan. */
  | "trial_start"
  /** Buys a plan without a free trial. */
  | "subscription_start"
  /** Creates an account (Google's standard name). */
  | "sign_up";

type Params = Record<string, string | number>;

const STORAGE_KEY = "eloq-analytics-consent";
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

export function setAnalyticsConsent(granted: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, granted ? "granted" : "denied");
  } catch {
    // Storage unavailable: asked again next time.
  }
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
  const events = waiting.splice(0);
  void apply(granted)
    .then(() => (granted ? Promise.all(events.map(([name, params]) => send(name, params))) : undefined))
    .catch(() => {});
}

/** Called once per page load: switches measuring on for someone who
 *  already said yes. */
export function startAnalytics(): void {
  if (analyticsAvailable() && getAnalyticsConsent() === "granted") void apply(true).catch(() => {});
}

const waiting: [AnalyticsEvent, Params][] = [];

/** Never throws and never waits: measuring must not get in the way. */
export function logEvent(name: AnalyticsEvent, params: Params = {}): void {
  if (!analyticsAvailable()) return;
  const consent = getAnalyticsConsent();
  if (consent === "granted") void send(name, params).catch(() => {});
  else if (consent === null && waiting.length < 20) waiting.push([name, params]);
}

/* ── The two SDKs ────────────────────────────────────────────────────── */

let web: Promise<Analytics> | null = null;
function webAnalytics(): Promise<Analytics> {
  web ??= import("firebase/analytics").then(({ initializeAnalytics, setConsent }) => {
    // Counting visits and which ads work, never personalized ads.
    setConsent({
      analytics_storage: "granted",
      ad_storage: "granted",
      ad_user_data: "granted",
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
  const status = granted ? ConsentStatus.Granted : ConsentStatus.Denied;
  const adStatus = isIosApp() ? ConsentStatus.Denied : status;
  await FirebaseAnalytics.setConsent({ type: ConsentType.AnalyticsStorage, status });
  await FirebaseAnalytics.setConsent({ type: ConsentType.AdStorage, status: adStatus });
  await FirebaseAnalytics.setConsent({ type: ConsentType.AdUserData, status: adStatus });
  await FirebaseAnalytics.setConsent({ type: ConsentType.AdPersonalization, status: ConsentStatus.Denied });
  // Off in Info.plist and the Android manifest until this.
  await FirebaseAnalytics.setEnabled({ enabled: granted });
}

async function send(name: AnalyticsEvent, params: Params): Promise<void> {
  if (isNativeApp()) {
    const { FirebaseAnalytics } = await import("@capacitor-firebase/analytics");
    await FirebaseAnalytics.logEvent({ name, params });
    return;
  }
  const { logEvent: logWebEvent } = await import("firebase/analytics");
  logWebEvent(await webAnalytics(), name as string, params);
}
