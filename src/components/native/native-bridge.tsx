"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { keepReminderOpen, logEvent } from "@/lib/analytics";
import { getOnboarding } from "@/lib/onboarding";
import { isNativeApp, NATIVE_AUTH_CALLBACK } from "@/lib/native";
import { reminderType } from "@/lib/reminders";
import { useUser } from "@/hooks/use-user";

/**
 * Native-app glue, mounted once in the root layout (renders nothing):
 * when Apple sign-in finishes in the browser sheet (Android) it comes back
 * to com.eloqoral.app://auth/callback?id_token=… — this catches that,
 * closes the sheet and finishes on the /auth/callback page inside the app.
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

  // The app is interactive: fade the loading screen out — but only after it
  // has had time to play through once, so it reads as an opening rather
  // than a flicker.
  useEffect(() => {
    const root = document.documentElement;
    if (!isNativeApp() || root.classList.contains("intro-done")) return;
    // The full opening on the very first launch; after that the app is a
    // daily habit, so it gets out of the way quickly.
    let firstLaunch = true;
    try {
      firstLaunch = !localStorage.getItem("eloq-launched");
      localStorage.setItem("eloq-launched", "1");
    } catch {
      // No storage: treat it as a first launch.
    }
    const MIN_VISIBLE_MS = firstLaunch ? 2600 : 1300;
    // Counted from when it started, which may be on the page the app
    // launched on (see nativeInitScript).
    let startedAt = Date.now() - performance.now();
    try {
      startedAt = Number(sessionStorage.getItem("eloq-intro-t0")) || startedAt;
    } catch {
      // No session storage: this page's own clock is close enough.
    }
    const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - startedAt));
    let done: number | undefined;
    const leave = window.setTimeout(() => {
      root.classList.add("intro-leaving");
      done = window.setTimeout(() => root.classList.add("intro-done"), 580);
    }, wait);
    return () => {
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
        // After "#", so the token never travels to a server.
        const answer = url.slice(NATIVE_AUTH_CALLBACK.length).replace(/^\?/, "");
        window.location.href = `/auth/callback#${answer}`;
      });
      // Tapping the daily reminder opens the challenges page.
      const tap = await LocalNotifications.addListener(
        "localNotificationActionPerformed",
        ({ notification }) => {
          const path = (notification.extra as { path?: string } | undefined)?.path;
          const type = reminderType(notification.id);
          if (type && path) keepReminderOpen(type);
          else if (type) logEvent("reminder_open", { reminder_type: type });
          if (path) window.location.href = path;
        },
      );
      // Back from the background, the purchases are checked again. "resume"
      // and not "appStateChange", which also fires with system sheets.
      const back = await App.addListener("resume", () => {
        void import("@/lib/purchases").then(({ syncOnResume }) => syncOnResume());
      });
      remove = () => {
        handle.remove();
        tap.remove();
        back.remove();
      };
    })();
    return () => remove?.();
  }, []);

  // Keeps the prices shown around the app equal to the store's.
  useEffect(() => {
    if (!isNativeApp()) return;
    void import("@/lib/purchases").then(({ loadStoreProducts }) => void loadStoreProducts());
  }, []);

  // Each time the app opens, and on every sign-in and sign-out: the
  // purchases on this phone go to our server, which checks them with the
  // store and saves them on the signed-in account (and checks the
  // account's own purchase again: renewed, cancelled, or bought on another
  // phone). Premium then follows the person to any phone.
  const { user, loading: userLoading } = useUser();
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!isNativeApp() || userLoading) return;
    void import("@/lib/purchases").then(({ syncDevicePremium }) => void syncDevicePremium());
  }, [userId, userLoading]);

  return null;
}
