import type { NextRequest } from "next/server";
import { storeRedirect } from "@/lib/store-links";

/** eloq-oral.com/tiktok — download link for the TikTok bio. */
export function GET(request: NextRequest) {
  return storeRedirect(request, "tiktok");
}
