import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native iOS app shell. It loads the live site (eloq-oral.com) instead of
 * a bundled copy, so every web deploy reaches the app immediately — the
 * app only needs a new App Store release when native code changes.
 * capacitor-www/ is just the offline fallback page.
 */
const config: CapacitorConfig = {
  appId: "com.eloqoral.app",
  appName: "Eloq",
  webDir: "capacitor-www",
  server: {
    url: "https://eloq-oral.com",
    errorPath: "index.html",
    // The site may redirect between the bare and the www address. Without
    // this, iOS treats the redirect as an external link and opens Safari.
    allowNavigation: ["eloq-oral.com", "www.eloq-oral.com"],
  },
  android: {
    // Same native plugins as iOS (see there): purchases through RevenueCat
    // (Google Play Billing on Android), not the older StoreKit-only plugin.
    includePlugins: [
      "@capacitor-community/keep-awake",
      "@capacitor/app",
      "@capacitor/browser",
      "@capacitor/haptics",
      "@capacitor/local-notifications",
      "@capacitor/share",
      "@capacitor/splash-screen",
      "@capacitor/status-bar",
      "@revenuecat/purchases-capacitor",
    ],
    backgroundColor: "#09090b",
  },
  ios: {
    // The native plugins built into the app. In-app purchases go through
    // RevenueCat; the older StoreKit plugin (@capgo/native-purchases) is
    // left out so the two never both handle the same transactions. Its
    // JavaScript stays in the website for apps installed before this build
    // (lib/purchases.ts picks whichever plugin the installed app has).
    // A new native plugin must be added to this list to be included.
    includePlugins: [
      "@capacitor-community/keep-awake",
      "@capacitor/app",
      "@capacitor/browser",
      "@capacitor/haptics",
      "@capacitor/local-notifications",
      "@capacitor/share",
      "@capacitor/splash-screen",
      "@capacitor/status-bar",
      "@revenuecat/purchases-capacitor",
    ],
    contentInset: "never",
    backgroundColor: "#09090b",
    // No Safari-style page previews on long-press: it's an app, not a browser.
    allowsLinkPreview: false,
  },
  plugins: {
    // The launch image (the logo) stays on screen while the site downloads,
    // and the site hides it the moment its loading screen is painted
    // (nativeInitScript) — otherwise there is a blank web view in between.
    // The duration is only the limit if the site never answers.
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 5000,
      launchFadeOutDuration: 250,
      backgroundColor: "#09090b",
      showSpinner: false,
    },
    LocalNotifications: {
      iconColor: "#6366f1",
    },
  },
};

export default config;
