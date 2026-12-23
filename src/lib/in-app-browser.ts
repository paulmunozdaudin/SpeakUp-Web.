/**
 * On the iPhone, the browser inside Instagram, Threads, Facebook, TikTok or
 * LinkedIn can't open the App Store: the link stalls or shows an error
 * (reported since July 2026, developer.apple.com/forums/thread/840249; Android
 * is fine). The way out is each app's own address for "open this in Safari".
 * They are undocumented, so they can stop working: test /ig from the
 * Instagram bio on a real iPhone now and then.
 */
const APPS: { ua: RegExp; exit: (url: string) => string; auto: boolean }[] = [
  { ua: /Instagram/i, exit: (url) => `instagram://extbrowser/?url=${encodeURIComponent(url)}`, auto: true },
  { ua: /Barcelona/i, exit: (url) => `barcelona://extbrowser/?url=${encodeURIComponent(url)}`, auto: true },
  // Facebook and Messenger only leave after a tap.
  { ua: /FBAN|FBAV|FB_IAB/i, exit: toSafari, auto: false },
  { ua: /musical_ly|BytedanceWebview|trill_|TikTok|LinkedInApp/i, exit: toSafari, auto: true },
];

function toSafari(url: string) {
  return `x-safari-${url}`;
}

/** The app whose browser can't reach the App Store, or undefined. */
export function stuckInApp(ua: string) {
  return /iPhone|iPad|iPod/i.test(ua) ? APPS.find((app) => app.ua.test(ua)) : undefined;
}
