import type { NextRequest } from "next/server";
import { storeRedirect } from "@/lib/store-links";

/** eloq-oral.com/meta — download link for Meta ads (Facebook and Instagram). */
export function GET(request: NextRequest) {
  return storeRedirect(request, "meta");
}
