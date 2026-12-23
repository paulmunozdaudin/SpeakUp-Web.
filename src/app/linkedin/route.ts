import type { NextRequest } from "next/server";
import { storeRedirect } from "@/lib/store-links";

/** eloq-oral.com/linkedin — download link for LinkedIn. */
export function GET(request: NextRequest) {
  return storeRedirect(request, "linkedin");
}
