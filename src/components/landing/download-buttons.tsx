"use client";

import { Apple, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDict } from "@/lib/i18n";
import { APP_STORE_URL, playStoreUrl } from "@/lib/store-links-public";
import { cn } from "@/utils/cn";

/** App Store and Google Play buttons, side by side. */
export function DownloadButtons({ className, light }: { className?: string; light?: boolean }) {
  const d = useDict();
  const style = light ? "bg-white text-accent hover:bg-white/90" : undefined;
  return (
    <div className={cn("flex flex-col items-center gap-3 sm:flex-row", className)}>
      <a href={APP_STORE_URL}>
        <Button size="lg" className={style}>
          <Apple className="h-4.5 w-4.5" />
          {d.landing.downloadIos}
        </Button>
      </a>
      <a href={playStoreUrl("web")}>
        <Button size="lg" className={style}>
          <Play className="h-4.5 w-4.5" />
          {d.landing.downloadAndroid}
        </Button>
      </a>
    </div>
  );
}
