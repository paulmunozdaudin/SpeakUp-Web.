/**
 * Store links, safe to use in the browser (see store-links.ts). Both stores
 * get the name of the channel the click came from, and count its downloads:
 * App Store Connect → Analytics → Campaigns (from 5 downloads per channel),
 * Play Console → Store analysis.
 */
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.eloqoral.app";
const APP_STORE_URL = "https://apps.apple.com/app/apple-store/id6849659343";

/** Our account's number in App Store Connect campaign links. Not a secret. */
const APPLE_PROVIDER = "129624042";

/** Channels whose source or medium is not simply their name and "social".
 *  Paid ads must say "cpc", or Google counts them as normal posts. */
const CHANNELS: Record<string, { source?: string; medium: string }> = {
  meta: { source: "facebook", medium: "cpc" },
  google: { medium: "cpc" },
  /** The buttons of our own website. */
  web: { medium: "referral" },
  /** eloq-oral.com/app, shared without saying where. */
  enlace: { medium: "referral" },
};

/** The channel in an address (?s=tiktok), cleaned; null if it has none.
 *  Apple takes 30 characters at most. */
export function channelFrom(params: URLSearchParams): string | null {
  return (
    (params.get("s") ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 30) || null
  );
}

export function appStoreUrl(channel: string) {
  return `${APP_STORE_URL}?pt=${APPLE_PROVIDER}&ct=${channel}&mt=8`;
}

export function playStoreUrl(channel: string) {
  const { source = channel, medium = "social" } = CHANNELS[channel] ?? {};
  const referrer = `utm_source=${source}&utm_medium=${medium}&utm_campaign=${channel}`;
  return `${PLAY_STORE_URL}&referrer=${encodeURIComponent(referrer)}`;
}
