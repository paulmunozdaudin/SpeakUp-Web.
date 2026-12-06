"use client";

import { Capacitor } from "@capacitor/core";

/**
 * Keeps the screen on while recording. With the iPhone's auto-lock at 30
 * seconds, a one-minute take spoken without touching the screen would
 * otherwise dim and lock halfway — and a locked phone stops listening.
 *
 * In the app it uses the KeepAwake plugin when the installed build has it;
 * otherwise (and on the website) the browser's Screen Wake Lock. Both are
 * best-effort: if neither is there, recording simply goes on as before.
 */
let sentinel: { release: () => Promise<void> } | null = null;
let wanted = false;

async function nativeKeepAwake(on: boolean): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("KeepAwake")) return false;
  try {
    const { KeepAwake } = await import("@capacitor-community/keep-awake");
    if (on) await KeepAwake.keepAwake();
    else await KeepAwake.allowSleep();
    return true;
  } catch {
    return false;
  }
}

async function requestWakeLock() {
  try {
    const wakeLock = (navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    }).wakeLock;
    if (!wakeLock) return;
    sentinel = await wakeLock.request("screen");
  } catch {
    sentinel = null;
  }
}

/** The browser drops the lock whenever the page is hidden; take it again
 *  when it comes back, if we still want it. */
function onVisibility() {
  if (wanted && document.visibilityState === "visible" && !sentinel) void requestWakeLock();
}

export async function keepScreenOn() {
  wanted = true;
  if (await nativeKeepAwake(true)) return;
  document.addEventListener("visibilitychange", onVisibility);
  await requestWakeLock();
}

export async function allowScreenOff() {
  wanted = false;
  document.removeEventListener("visibilitychange", onVisibility);
  await nativeKeepAwake(false);
  const current = sentinel;
  sentinel = null;
  await current?.release().catch(() => {});
}
