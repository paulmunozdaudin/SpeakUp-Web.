import type { NextRequest } from "next/server";
import { storeRedirect } from "@/lib/store-links";

/** eloq-oral.com/ig — download link for Instagram stories and bio. */
export function GET(request: NextRequest) {
  return storeRedirect(request, "instagram");
}
