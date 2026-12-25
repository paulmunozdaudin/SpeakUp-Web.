"use client";

/**
 * Helpers for when the site runs inside the native iOS app (Capacitor,
 * see capacitor.config.ts). Everything here is a no-op on the regular web,
 * so callers never need their own platform checks beyond isNativeApp().
 */

import { Capacitor } from "@capacitor/core";

export { APP_URL_SCHEME, NATIVE_AUTH_CALLBACK } from "@/lib/native-callback";

/** Inline <head> script, right before nativeInitScript. Android only connects
 *  the page with the app on the exact address the app opens (server.url in
 *  capacitor.config.ts), and the domain sends that one to www — there the app
 *  looked like the website, without prices. The channel to the app is open on
 *  www too, so the page brings the missing half: public/android-bridge.js.
 *  document.write keeps the order: the next script waits for it. Does nothing
 *  in the iPhone app, on the web, or once Android has connected the page. */
export const androidConnectScript = `
(function () {
  try {
    if (window.androidBridge && !window.Capacitor) {
      document.write('<script src="/android-bridge.js"><\\/script>');
    }
  } catch (e) {}
})();
`;

/** Inline <head> script: runs before first paint, so the app never
 *  flashes web-only UI. Capacitor injects window.Capacitor at document
 *  start. In the app, the marketing landing is skipped entirely (the app
 *  opens on its own home screen), and the loading screen (AppIntro) shows on the
 *  first load of each launch. */
export const nativeInitScript = `
(function () {
  try {
    var c = window.Capacitor;
    if (c && c.isNativePlatform && c.isNativePlatform()) {
      var root = document.documentElement;
      root.classList.add("native-app");
      // React owns <html>'s class attribute: if it ever has to render the
      // document again on the client (a hydration error does that), it
      // writes its own value back and these classes are gone — the app
      // would turn into the website mid-launch. Put them straight back
      // (before the next paint, so nothing flickers or restarts).
      try {
        var ours = ["native-app", "dark", "intro-done", "intro-leaving", "app-immersive"];
        var kept = [];
        new MutationObserver(function () {
          if (root.classList.contains("native-app")) {
            kept = ours.filter(function (c) { return root.classList.contains(c); });
          } else {
            root.classList.add("native-app");
            kept.forEach(function (c) { root.classList.add(c); });
          }
        }).observe(root, { attributes: true, attributeFilter: ["class"] });
      } catch (e) {}
      // Loading screen: once per app launch (sessionStorage lives as long
      // as the app's web view does). The app launches on "/", which only
      // redirects (below): the loading screen starts playing there, and
      // the page it lands on carries on from the same point instead of
      // starting over — "eloq-intro-t0" is when it was first on screen,
      // --intro-elapsed how far in the new page must pick it up (see
      // globals.css).
      var redirecting = location.pathname === "/";
      try {
        if (!redirecting && sessionStorage.getItem("eloq-intro")) {
          root.classList.add("intro-done");
        } else {
          var now = Date.now();
          var elapsed = now - (Number(sessionStorage.getItem("eloq-intro-t0")) || now);
          if (elapsed > 0 && elapsed < 5000) {
            root.style.setProperty("--intro-elapsed", elapsed / 1000 + "s");
          } else {
            // Not started yet (or left over from long ago): it begins
            // when it is first painted, below.
            sessionStorage.removeItem("eloq-intro-t0");
          }
          if (!redirecting) sessionStorage.setItem("eloq-intro", "1");
        }
      } catch (e) {}
      // The native splash (the launch image, kept up by the SplashScreen
      // plugin while the site downloads) hands over as soon as this page's
      // styles are in and the loading screen is painted — so there is
      // never an empty screen in between. Older builds of the app have no
      // such plugin; then there is nothing to hide.
      try {
        var hideSplash = function () {
          try {
            var has = (c.PluginHeaders || []).some(function (p) { return p.name === "SplashScreen"; });
            if (has && c.nativePromise) {
              var done = c.nativePromise("SplashScreen", "hide", { fadeOutDuration: 250 });
              if (done && done.catch) done.catch(function () {});
            }
          } catch (e) {}
        };
        var tries = 0;
        var whenPainted = function () {
          var intro = document.getElementById("app-intro");
          var styled = intro && getComputedStyle(intro).position === "fixed";
          if (styled) {
            // The loading screen starts counting from the first time it is
            // actually on screen — on whichever page that happens.
            try {
              if (!sessionStorage.getItem("eloq-intro-t0")) sessionStorage.setItem("eloq-intro-t0", String(Date.now()));
            } catch (e) {}
          }
          if (styled || root.classList.contains("intro-done") || ++tries > 300) requestAnimationFrame(hideSplash);
          else requestAnimationFrame(whenPainted);
        };
        requestAnimationFrame(whenPainted);
      } catch (e) {}
      // The loading screen shows the tagline in the user's language.
      var lang = "en";
      try {
        var stored = localStorage.getItem("eloq-locale");
        var l = (stored || navigator.language || "en").toLowerCase();
        lang = l.indexOf("es") === 0 ? "es" : l.indexOf("fr") === 0 ? "fr" : "en";
      } catch (e) {}
      root.setAttribute("data-intro-lang", lang);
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

/** The Android app (Google Play), as opposed to the iOS one or the web. */
export function isAndroidApp(): boolean {
  return isNativeApp() && Capacitor.getPlatform() === "android";
}

export function isIosApp(): boolean {
  return isNativeApp() && Capacitor.getPlatform() === "ios";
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

/** One knock of the phone. */
export async function hapticTap(strength: "Light" | "Medium" | "Heavy" = "Light"): Promise<void> {
  if (!isNativeApp() || !hapticsEnabled()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle[strength] });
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
