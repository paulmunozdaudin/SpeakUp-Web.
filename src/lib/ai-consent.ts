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

/** Set once the app has said what the microphone is for. */
const MIC_KEY = "eloq-mic-explained";

/** What the sheet has to ask, and who to tell. A plain Event (from the
 *  settings switch) asks for the permission to send, with nobody waiting. */
export interface BeforeRecording {
  consent: boolean;
  microphone: boolean;
  done: (ready: boolean) => void;
}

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

export function setMicrophoneExplained(): void {
  try {
    window.localStorage.setItem(MIC_KEY, "1");
  } catch {
    // Storage unavailable: said again next time.
  }
}

/** Whether the phone is still going to ask for the microphone and nobody
 *  has said why yet. */
async function microphoneNeedsExplaining(): Promise<boolean> {
  try {
    if (window.localStorage.getItem(MIC_KEY)) return false;
  } catch {
    // Storage unavailable: the phone's own answer decides.
  }
  try {
    const answer = await navigator.permissions.query({ name: "microphone" as PermissionName });
    return answer.state === "prompt";
  } catch {
    return true;
  }
}

/** True when a recording may start. The first time in the native app it
 *  opens one sheet that says what the microphone is for and asks for the
 *  permission to send the practice, and waits for the answer: the phone's
 *  own question comes right after. The website is covered by its privacy
 *  policy, and the browser asks for the microphone there. */
export async function readyToRecord(): Promise<boolean> {
  if (!isNativeApp()) return true;
  const consent = !hasAiConsent();
  const microphone = await microphoneNeedsExplaining();
  if (!consent && !microphone) return true;
  return new Promise((done) => {
    const detail: BeforeRecording = { consent, microphone, done };
    window.dispatchEvent(new CustomEvent(AI_CONSENT_REQUEST_EVENT, { detail }));
  });
}
