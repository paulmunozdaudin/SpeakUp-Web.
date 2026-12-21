"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isInformativeWeb } from "@/lib/web-mode";

/**
 * Wraps the parts of Eloq that only work inside the apps. On the public
 * website they send the visitor to the home page (which invites them to
 * download the app); nothing is shown meanwhile.
 */
export function AppOnly({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (isInformativeWeb()) router.replace("/");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setAllowed(true);
  }, [router]);

  return allowed ? <>{children}</> : null;
}
