"use client";

import { Apple, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChannel } from "@/hooks/use-channel";
import { useDict } from "@/lib/i18n";
import { appStoreUrl, playStoreUrl } from "@/lib/store-links-public";
import { cn } from "@/utils/cn";

/** App Store and Google Play buttons, side by side. */
export function DownloadButtons({ className, light }: { className?: string; light?: boolean }) {
  const d = useDict();
  const channel = useChannel();
  const style = light ? "bg-white text-accent hover:bg-white/90" : undefined;
  return (
    <div className={cn("flex flex-col items-center gap-3 sm:flex-row", className)}>
      <a href={appStoreUrl(channel)}>
        <Button size="lg" className={style}>
          <Apple className="h-4.5 w-4.5" />
          {d.landing.downloadIos}
        </Button>
      </a>
      <a href={playStoreUrl(channel)}>
        <Button size="lg" className={style}>
          <Play className="h-4.5 w-4.5" />
          {d.landing.downloadAndroid}
        </Button>
      </a>
    </div>
  );
}
