import type { NextRequest } from "next/server";
import { storeRedirect } from "@/lib/store-links";

/** eloq-oral.com/app — general download link. */
export function GET(request: NextRequest) {
  return storeRedirect(request, "enlace");
}
