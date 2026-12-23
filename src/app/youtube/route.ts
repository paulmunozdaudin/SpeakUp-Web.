import type { NextRequest } from "next/server";
import { storeRedirect } from "@/lib/store-links";

/** eloq-oral.com/youtube — download link for the YouTube channel (Shorts). */
export function GET(request: NextRequest) {
  return storeRedirect(request, "youtube");
}
