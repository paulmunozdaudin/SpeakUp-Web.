import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Native iOS app shell. It loads the live site (eloq-oral.com) instead of
 * a bundled copy, so every web deploy reaches the app immediately — the
 * app only needs a new App Store release when native code changes.
 * capacitor-www/ is just the offline fallback page.
 *
 * ELOQ_TEST_URL makes a test app that loads a Vercel preview instead (only
 * for TestFlight, see scripts/ios-app.mjs). It is read when `cap sync`
 * runs, and never written here: it carries a private link. Xcode refuses to
 * archive a store build with it (ios/App/check-server-url.sh).
 */
const TEST_URL = process.env.ELOQ_TEST_URL;

const config: CapacitorConfig = {
  appId: "com.eloqoral.app",
  appName: "Eloq",
  webDir: "capacitor-www",
  server: {
    url: TEST_URL ?? "https://eloq-oral.com",
    errorPath: "index.html",
    // The site may redirect between the bare and the www address. Without
    // this, iOS treats the redirect as an external link and opens Safari.
    allowNavigation: TEST_URL ? [new URL(TEST_URL).hostname] : ["eloq-oral.com", "www.eloq-oral.com"],
  },
  android: {
    // Same native plugins as iOS (see there).
    includePlugins: [
      "@capacitor-community/keep-awake",
      "@capacitor/app",
      "@capacitor/browser",
      "@capacitor/haptics",
      "@capacitor/local-notifications",
      "@capacitor/share",
      "@capacitor/splash-screen",
      "@capacitor/status-bar",
      "@capacitor-firebase/analytics",
      "@capgo/capacitor-social-login",
      "@capgo/native-purchases",
    ],
    backgroundColor: "#09090b",
  },
  ios: {
    // The native plugins built into the app. A new one must be added to
    // this list to be included.
    includePlugins: [
      "@capacitor-community/keep-awake",
      "@capacitor/app",
      "@capacitor/browser",
      "@capacitor/haptics",
      "@capacitor/local-notifications",
      "@capacitor/share",
      "@capacitor/splash-screen",
      "@capacitor/status-bar",
      "@capacitor-firebase/analytics",
      "@capgo/capacitor-social-login",
      "@capgo/native-purchases",
    ],
    contentInset: "never",
    backgroundColor: "#09090b",
    // No Safari-style page previews on long-press: it's an app, not a browser.
    allowsLinkPreview: false,
    // The test app can be inspected from Safari on a Mac.
    ...(TEST_URL ? { webContentsDebuggingEnabled: true } : {}),
  },
  experimental: {
    ios: {
      spm: {
        // Google Analytics without Apple's advertising id (IDFA): no "allow
        // tracking" prompt, and Eloq keeps declaring that it doesn't track.
        swiftToolsVersion: "6.1",
        packageTraits: { "@capacitor-firebase/analytics": ["AnalyticsWithoutAdIdSupport"] },
        // Its folder is called "analytics", which clashes with another package.
        packageOptions: { "@capacitor-firebase/analytics": { symlink: true } },
      },
    },
  },
  plugins: {
    // Native sign-in (1.1): the Apple sheet on iPhone, Google's account
    // picker on Android (see src/lib/social-auth.ts). Only the providers
    // used are bundled; Facebook is left out entirely (no SDK, no
    // advertising-ID permission).
    SocialLogin: {
      providers: {
        google: true,
        apple: true,
        facebook: false,
        twitter: false,
      },
      logLevel: 1,
    },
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
