"use client";

/**
 * Helpers for when the site runs inside the native iOS app (Capacitor,
 * see capacitor.config.ts). Everything here is a no-op on the regular web,
 * so callers never need their own platform checks beyond isNativeApp().
 */

import { Capacitor } from "@capacitor/core";

/** Custom URL scheme registered in ios/App/App/Info.plist — OAuth
 *  redirects back into the app through it. */
export const APP_URL_SCHEME = "com.eloqoral.app";
export const NATIVE_AUTH_CALLBACK = `${APP_URL_SCHEME}://auth/callback`;

/** Inline <head> script: runs before first paint, so the app never
 *  flashes web-only UI. Capacitor injects window.Capacitor at document
 *  start. In the app, the marketing landing is skipped entirely (the app
 *  opens on its own home screen), the theme is always dark, and the
 *  loading screen (AppIntro) shows on the first load of each launch. */
export const nativeInitScript = `
(function () {
  try {
    var c = window.Capacitor;
    if (c && c.isNativePlatform && c.isNativePlatform()) {
      document.documentElement.classList.add("native-app", "dark");
      try { localStorage.setItem("eloq-theme", "dark"); } catch (e) {}
      // Loading screen: once per app launch (sessionStorage lives as long
      // as the app's web view does). The launch URL "/" only redirects
      // (below), so it must not count as the one showing — the loading
      // screen just covers it and plays on the page it lands on.
      var redirecting = location.pathname === "/";
      try {
        if (!redirecting) {
          if (sessionStorage.getItem("eloq-intro")) document.documentElement.classList.add("intro-done");
          else sessionStorage.setItem("eloq-intro", "1");
        }
      } catch (e) {}
      // The loading screen shows the tagline in the user's language.
      var lang = "en";
      try {
        var stored = localStorage.getItem("eloq-locale");
        var l = (stored || navigator.language || "en").toLowerCase();
        lang = l.indexOf("es") === 0 ? "es" : l.indexOf("fr") === 0 ? "fr" : "en";
      } catch (e) {}
      document.documentElement.setAttribute("data-intro-lang", lang);
      // First launch ever: the welcome questions; afterwards, the home screen.
      if (redirecting) {
        var first = false;
        try { first = !localStorage.getItem("eloq-onboarding"); } catch (e) {}
        location.replace(first ? "/welcome" : "/home");
      }
    }
  } catch (e) {}
})();
`;

export function isNativeApp(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

/** Vibration can be turned off in the app's settings (on by default). */
const HAPTICS_KEY = "eloq-haptics";

export function hapticsEnabled(): boolean {
  try {
    return window.localStorage.getItem(HAPTICS_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.removeItem(HAPTICS_KEY);
    else window.localStorage.setItem(HAPTICS_KEY, "off");
  } catch {
    // Storage unavailable: vibration simply stays on.
  }
}

/** Light tap feedback — silently skipped on the web. */
export async function hapticSuccess(): Promise<void> {
  if (!isNativeApp() || !hapticsEnabled()) return;
  try {
    const { Haptics, NotificationType } = await import("@capacitor/haptics");
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Haptics unavailable — never worth surfacing.
  }
}

export async function hapticTap(): Promise<void> {
  if (!isNativeApp() || !hapticsEnabled()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Haptics unavailable — never worth surfacing.
  }
}

/** Native share sheet in the app, Web Share API (or clipboard) on the web.
 *  Resolves to "copied" when it fell back to copying the text. */
export async function shareText(text: string, url: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (isNativeApp()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ text, url });
      return "shared";
    }
    if (navigator.share) {
      await navigator.share({ text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
