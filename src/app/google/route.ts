import type { NextRequest } from "next/server";
import { homeRedirect } from "@/lib/store-links";

/** eloq-oral.com/google — link for Google ads: our home page, not the store. */
export function GET(request: NextRequest) {
  return homeRedirect(request, "google");
}
