"use client";

import { CreditCard, Send, Smartphone, X } from "lucide-react";
import { useLocale } from "@/lib/i18n";
import { PARENTS_URL, PAYWALL_COPY, storeCopy } from "@/lib/paywall-copy";
import { logEvent } from "@/lib/analytics";
import { shareText } from "@/lib/native";
import { EloqMark } from "@/components/ui/eloq-mark";

/**
 * "Ask your parents": for students without a card. Three steps — send
 * them the message (a link to a page that explains Eloq to parents), they
 * pay however suits them (Apple's Ask to Buy, or on the student's phone),
 * and Eloq unlocks by itself.
 */
export function AskParentsSheet({ onClose }: { onClose: () => void }) {
  const { locale } = useLocale();
  const t = storeCopy(PAYWALL_COPY[locale]).parents;

  const step = "flex items-center gap-3.5";
  const number = "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[16px] font-bold text-white";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-background px-5 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+14px)]"
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface text-muted"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-accent">{t.eyebrow}</p>
            <h1 className="text-[26px] font-bold leading-tight tracking-tight">{t.title}</h1>
          </div>
        </div>

        <section className="mt-6 rounded-3xl bg-surface p-4">
          <div className={step}>
            <span className={`${number} bg-accent`}>1</span>
            <p className="text-[17px] font-semibold">{t.step1}</p>
          </div>
          <div className="mt-3.5 flex items-center gap-3 rounded-2xl bg-background/60 p-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0f0a1f]">
              <EloqMark className="h-7 w-7" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold">{t.cardTitle}</span>
              <span className="block text-[13px] leading-snug text-muted">{t.cardText}</span>
            </span>
          </div>
        </section>

        <section className="mt-3 rounded-3xl border border-accent/30 bg-accent-soft p-4">
          <div className={step}>
            <span className={`${number} bg-accent`}>2</span>
            <p className="text-[17px] font-semibold">{t.step2}</p>
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            {[
              { icon: Smartphone, title: t.theirPhoneTitle, text: t.theirPhoneText, note: t.theirPhoneNote },
              { icon: CreditCard, title: t.yourPhoneTitle, text: t.yourPhoneText, note: t.yourPhoneNote },
            ].map(({ icon: Icon, title, text, note }) => (
              <div key={title} className="rounded-2xl bg-background/70 p-3">
                <Icon className="h-5 w-5 text-accent" />
                <p className="mt-2 text-[14.5px] font-semibold leading-tight">{title}</p>
                <p className="mt-1 text-[12.5px] leading-snug text-muted">{text}</p>
                <p className="mt-1.5 text-[12px] font-medium leading-snug text-accent">{note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-3 rounded-3xl bg-surface p-4">
          <div className={step}>
            <span className={`${number} bg-success`}>3</span>
            <span>
              <span className="block text-[17px] font-semibold">{t.step3}</span>
              <span className="block text-[13.5px] text-muted">{t.step3Text}</span>
            </span>
          </div>
        </section>

        <div className="mt-auto space-y-2.5 pt-6">
          <button
            type="button"
            onClick={async () => {
              const result = await shareText(t.message, PARENTS_URL);
              if (result === "shared") logEvent("share", { method: "system", content_type: "ask_parents" });
            }}
            className="flex h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent text-[16px] font-semibold text-white active:opacity-80"
          >
            <Send className="h-[18px] w-[18px]" />
            {t.send}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-[54px] w-full cursor-pointer items-center justify-center rounded-2xl border border-border text-[16px] font-semibold active:opacity-80"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
