"use client";

import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LanguageToggle } from "@/components/theme/language-toggle";
import { useChannel } from "@/hooks/use-channel";
import { useDict } from "@/lib/i18n";

export function Navbar() {
  const d = useDict();
  const channel = useChannel();

  const links = [
    { href: "#features", label: d.nav.features },
    { href: "#how-it-works", label: d.nav.howItWorks },
    { href: "#faq", label: d.nav.faq },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 sm:px-10">
        <Logo />
        <div className="hidden items-center gap-10 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <LanguageToggle />
          <ThemeToggle />
          <a href={`/app?s=${channel}`}>
            <Button size="sm">{d.landing.downloadShort}</Button>
          </a>
        </div>
      </nav>
    </header>
  );
}
