"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/theme/language-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useDict, useLocale } from "@/lib/i18n";
import { isNativeApp } from "@/lib/native";
import type { LegalContent } from "@/content/legal/types";

/** Shared reading layout for /privacy, /terms and /support — follows the site's
 *  language toggle, so switching languages anywhere carries over here too.
 *  `top`: something to show before the text. */
export function LegalPage({ content, top }: { content: LegalContent; top?: React.ReactNode }) {
  const { locale } = useLocale();
  const d = useDict();
  const doc = content[locale];

  return (
    <main className="mx-auto max-w-2xl px-4 pb-12 pt-[calc(env(safe-area-inset-top)+3rem)] sm:px-6 sm:pb-16 sm:pt-[calc(env(safe-area-inset-top)+4rem)]">
      <div className="mb-10 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-1">
          <Link
            href="/"
            onClick={(event) => {
              // Inside the app there is no browser back button: return to
              // the screen the reader came from (sign-up, profile…).
              if (isNativeApp() && window.history.length > 1) {
                event.preventDefault();
                window.history.back();
              }
            }}
            className="inline-flex items-center gap-1.5 px-2 text-sm text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="web-only">{d.common.home}</span>
            <span className="app-only">{d.appLegal.back}</span>
          </Link>
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </div>

      {top}

      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {doc.title}
      </h1>
      <p className="mt-2 text-sm text-muted">{doc.updated}</p>
      <p className="mt-6 text-base leading-relaxed text-muted">{doc.intro}</p>

      <div className="mt-10 space-y-8">
        {doc.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold tracking-tight">
              {section.heading}
            </h2>
            <div className="mt-2.5 space-y-3">
              {section.paragraphs.map((paragraph, i) => (
                <p key={i} className="text-sm leading-relaxed text-muted">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
