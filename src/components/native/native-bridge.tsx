"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getOnboarding } from "@/lib/onboarding";
import { hapticTap, isNativeApp, NATIVE_AUTH_CALLBACK } from "@/lib/native";

/**
 * Native-app glue, mounted once in the root layout (renders nothing):
 * when Google sign-in finishes in the system browser it redirects to
 * com.eloqoral.app://auth/callback?code=… — this catches that, closes the
 * browser sheet and finishes the login through the normal /auth/callback
 * route inside the app's web view (which holds the PKCE verifier cookie).
 * It also routes taps on the daily-reminder notification, and keeps the
 * marketing landing out of the app: any in-app navigation to "/" (sign
 * out, a "home" link) lands on the app's home screen instead.
 */
export function NativeBridge() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname === "/" && isNativeApp()) router.replace(getOnboarding() ? "/home" : "/welcome");
  }, [pathname, router]);

  // The app is interactive: fade the loading screen out. It stays at least
  // long enough for one burst of the logo's vibration, so it never just
  // flickers, and the phone gives three light taps to go with it.
  useEffect(() => {
    const root = document.documentElement;
    if (!isNativeApp() || root.classList.contains("intro-done")) return;
    const MIN_VISIBLE_MS = 1200;
    const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
    let done: number | undefined;
    const taps = [0, 90, 180].map((delay) => window.setTimeout(() => void hapticTap(), delay));
    const leave = window.setTimeout(() => {
      root.classList.add("intro-leaving");
      done = window.setTimeout(() => root.classList.add("intro-done"), 320);
    }, wait);
    return () => {
      taps.forEach((tap) => window.clearTimeout(tap));
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, []);

  useEffect(() => {
    if (!isNativeApp()) return;
    let remove: (() => void) | undefined;
    (async () => {
      const [{ App }, { Browser }, { LocalNotifications }] = await Promise.all([
        import("@capacitor/app"),
        import("@capacitor/browser"),
        import("@capacitor/local-notifications"),
      ]);
      const handle = await App.addListener("appUrlOpen", ({ url }) => {
        if (!url.startsWith(NATIVE_AUTH_CALLBACK)) return;
        Browser.close().catch(() => {});
        const query = url.slice(NATIVE_AUTH_CALLBACK.length);
        window.location.href = `/auth/callback${query}`;
      });
      // Tapping the daily reminder opens the challenges page.
      const tap = await LocalNotifications.addListener(
        "localNotificationActionPerformed",
        ({ notification }) => {
          const path = (notification.extra as { path?: string } | undefined)?.path;
          if (path) window.location.href = path;
        },
      );
      remove = () => {
        handle.remove();
        tap.remove();
      };
    })();
    return () => remove?.();
  }, []);

  return null;
}
