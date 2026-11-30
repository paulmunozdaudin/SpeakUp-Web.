"use client";

/**
 * Explicit permission to send practice data (voice, transcript, camera
 * frames) to the third-party AI service that analyses it. Apple requires
 * asking before any such sharing (App Review guideline 5.1.2(i)), so the
 * native app asks once, before the first recording; the answer lives on
 * the device and can be withdrawn from the profile.
 */

import { isNativeApp } from "@/lib/native";

const STORAGE_KEY = "eloq-ai-consent";
/** Fired on window to open the consent sheet (see AiConsentSheet). */
export const AI_CONSENT_REQUEST_EVENT = "eloq-ai-consent-request";
/** Fired on window whenever the stored answer changes. */
export const AI_CONSENT_CHANGE_EVENT = "eloq-ai-consent-change";

export function hasAiConsent(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "granted";
  } catch {
    return false;
  }
}

export function setAiConsent(granted: boolean): void {
  try {
    if (granted) window.localStorage.setItem(STORAGE_KEY, "granted");
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable: the sheet simply asks again next time.
  }
  window.dispatchEvent(new Event(AI_CONSENT_CHANGE_EVENT));
}

/** True when a recording may start. In the native app without consent it
 *  opens the sheet instead and returns false — the user taps record again
 *  after agreeing. The website is covered by its privacy policy. */
export function ensureAiConsent(): boolean {
  if (!isNativeApp() || hasAiConsent()) return true;
  window.dispatchEvent(new Event(AI_CONSENT_REQUEST_EVENT));
  return false;
}
