"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";

const STORAGE_KEY = "eloq-cookie-notice-dismissed";

/**
 * Purely informational — where Analytics isn't switched on (see AnalyticsConsent)
 * we only keep the session and the preferences on the device, neither of which requires opt-in consent
 * under GDPR/CNIL guidance (see /cookies). This just discloses that, once,
 * rather than asking for a choice that isn't actually there to make.
 */
export function CookieNotice() {
  const d = useDict();
  const [visible, setVisible] = useState(false);
  const noticeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (!localStorage.getItem(STORAGE_KEY)) setVisible(true);
    } catch {
      // localStorage unavailable (private mode, etc.) — skip silently.
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Ignore — worst case the notice reappears next visit.
    }
  }

  // It only informs — there is nothing to accept — so it never stands in
  // the way: a tap anywhere else counts as read and goes through to what
  // was tapped (on a phone it sits at the top, clear of the buttons at the bottom).
  useEffect(() => {
    if (!visible) return;
    const onTap = (event: PointerEvent) => {
      if (noticeRef.current?.contains(event.target as Node)) return;
      dismiss();
    };
    document.addEventListener("pointerdown", onTap, true);
    return () => document.removeEventListener("pointerdown", onTap, true);
  }, [visible]);

  if (!visible) return null;

  // A small note above the navigation, not a wall across the screen: there
  // is nothing to choose here, so it must not get in the way of the app.
  return (
    <div ref={noticeRef} className="pointer-events-auto web-only fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)] z-50 md:top-auto mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)] md:bottom-4">
      <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-muted">
        {d.cookieNotice.text}{" "}
        <Link href="/cookies" className="underline hover:text-foreground">
          {d.cookieNotice.link}
        </Link>
      </p>
      <Button size="sm" variant="secondary" onClick={dismiss} className="shrink-0">
        {d.cookieNotice.dismiss}
      </Button>
    </div>
  );
}
