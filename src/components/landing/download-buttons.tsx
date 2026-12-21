"use client";

import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";
import { cn } from "@/utils/cn";

/** Google Play button (eloq-oral.com/app sends each visitor to the store)
 *  and a note that the iPhone app is coming. */
export function DownloadButtons({ className, light }: { className?: string; light?: boolean }) {
  const d = useDict();
  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <a href="/app">
        <Button size="lg" className={light ? "bg-white text-accent hover:bg-white/90" : undefined}>
          <Smartphone className="h-4.5 w-4.5" />
          {d.landing.downloadAndroid}
        </Button>
      </a>
      <span className={cn("text-sm", light ? "text-white/80" : "text-muted")}>{d.landing.iphoneSoon}</span>
    </div>
  );
}
