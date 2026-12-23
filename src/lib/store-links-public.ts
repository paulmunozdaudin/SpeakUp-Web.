/** Store links, safe to use in the browser (see store-links.ts). */
export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.eloqoral.app";

export const APP_STORE_URL = "https://apps.apple.com/app/id6849659343";

/** Google Play link tagged with where the click came from. */
export function playStoreUrl(source: string) {
  const referrer = `utm_source=${source}&utm_medium=social&utm_campaign=enlace_corto`;
  return `${PLAY_STORE_URL}&referrer=${encodeURIComponent(referrer)}`;
}
