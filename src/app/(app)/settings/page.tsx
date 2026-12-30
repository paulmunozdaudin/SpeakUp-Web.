"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileText,
  Gauge,
  GraduationCap,
  Globe,
  LifeBuoy,
  Moon,
  Share2,
  ShieldCheck,
  Smartphone,
  Sun,
  User as UserIcon,
  Vibrate,
  Volume2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AccountActions } from "@/components/settings/account-actions";
import { AnalyticsRow } from "@/components/settings/analytics-row";
import { ROW, RowIcon, Section, Toggle } from "@/components/settings/ui";
import { useMounted } from "@/hooks/use-mounted";
import { useUser } from "@/hooks/use-user";
import { useTheme, type Theme } from "@/components/theme/theme-provider";
import { useOnboarding } from "@/hooks/use-onboarding";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { usePremium } from "@/hooks/use-premium";
import { useDict, useLocale, type Locale } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { isAdminEmail } from "@/lib/admin";
import { premiumHint } from "@/lib/plans";
import { manageSubscription } from "@/lib/purchases";
import { ADMIN_PREVIEW_EVENT, adminUsesPremium, setAdminUsesPremium } from "@/lib/admin-preview";
import {
  AI_CONSENT_CHANGE_EVENT,
  AI_CONSENT_REQUEST_EVENT,
  hasAiConsent,
  setAiConsent,
} from "@/lib/ai-consent";
import { hapticTap, hapticsEnabled, isNativeApp, setHapticsEnabled, shareText } from "@/lib/native";
import { setSoundsEnabled, soundChord, soundsEnabled, wakeSounds } from "@/lib/sounds";
import {
  DEFAULT_REMINDER,
  disableReminder,
  enableReminder,
  formatTime,
  readReminder,
  type ReminderSettings,
} from "@/lib/reminders";
import { logEvent } from "@/lib/analytics";
import { cn } from "@/utils/cn";

const LANGUAGES: { value: Locale; label: string }[] = [
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
];

const THEMES: { value: Theme; label: "themeLight" | "themeDark" | "themeSystem"; icon: LucideIcon }[] = [
  { value: "light", label: "themeLight", icon: Sun },
  { value: "dark", label: "themeDark", icon: Moon },
  { value: "system", label: "themeSystem", icon: Smartphone },
];

/**
 * Everything you can change, in one place: account, appearance (light,
 * dark or the device's), language, the practice
 * reminder, vibration, the permission to analyse with AI, legal and help.
 * Reached from the gear on the profile.
 */
export default function SettingsPage() {
  const d = useDict();
  const a = d.appUi;
  const r = d.challenges.reminder;
  const { locale, setLocale } = useLocale();
  const { user, loading: userLoading } = useUser();
  const plan = useOnboarding();
  const premium = usePremium();
  // Without Premium the only way back is the Premium screen (PaywallGate).
  const locked = useFreeQuota()?.left === 0;
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const [languageOpen, setLanguageOpen] = useState(false);
  const [reminder, setReminder] = useState<ReminderSettings>(DEFAULT_REMINDER);
  const [reminderDenied, setReminderDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [haptics, setHaptics] = useState(true);
  const [sounds, setSounds] = useState(true);
  const [aiGranted, setAiGranted] = useState(false);
  const [adminPremium, setAdminPremium] = useState(false);
  const [version, setVersion] = useState<string | null>(null);

  // Stored preferences and the app's version are browser-only facts.
  useEffect(() => {
    const syncConsent = () => setAiGranted(hasAiConsent());
    const syncAdmin = () => setAdminPremium(adminUsesPremium());
    /* eslint-disable react-hooks/set-state-in-effect */
    setReminder(readReminder());
    setHaptics(hapticsEnabled());
    setSounds(soundsEnabled());
    syncConsent();
    syncAdmin();
    /* eslint-enable react-hooks/set-state-in-effect */
    window.addEventListener(AI_CONSENT_CHANGE_EVENT, syncConsent);
    window.addEventListener(ADMIN_PREVIEW_EVENT, syncAdmin);
    if (isNativeApp()) {
      import("@capacitor/app")
        .then(({ App }) => App.getInfo())
        .then((info) => setVersion(info.version))
        .catch(() => {});
    }
    return () => {
      window.removeEventListener(AI_CONSENT_CHANGE_EVENT, syncConsent);
      window.removeEventListener(ADMIN_PREVIEW_EVENT, syncAdmin);
    };
  }, []);

  const name =
    user?.fullName || plan?.name || d.profile.guestName;

  async function turnReminderOn(hour: number, minute: number) {
    setBusy(true);
    const ok = await enableReminder({ hour, minute, days: reminder.days }, premium.isPremium, {
      title: r.notificationTitle,
      body: r.notificationBody,
    });
    setReminderDenied(!ok);
    if (ok) setReminder(readReminder());
    setBusy(false);
  }

  async function turnReminderOff() {
    setBusy(true);
    await disableReminder();
    setReminder((current) => ({ ...current, enabled: false }));
    setBusy(false);
  }

  const time = formatTime(reminder.hour, reminder.minute);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <Link href={locked ? "/premium" : "/profile"} className="-ml-1 inline-flex items-center text-[13px] font-semibold text-muted">
          <ChevronLeft className="h-4.5 w-4.5" />
          {locked ? d.premium.back : d.profile.title}
        </Link>
        <h1 className="mt-2 text-[34px] font-bold leading-none tracking-tight">{a.settings}</h1>
      </div>

      <Section title={a.account}>
        {user ? (
          <div className={ROW}>
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-accent font-bold text-white">
              {name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{name}</span>
              <span className="selectable block truncate text-[12.5px] text-muted">{user.email}</span>
            </span>
          </div>
        ) : (
          <Link href="/login" className={cn(ROW, userLoading && "opacity-60")}>
            <RowIcon icon={UserIcon} color="#4f46e5" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{a.signInRow}</span>
              <span className="block text-[12.5px] leading-snug text-muted">{a.guestHint}</span>
            </span>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
          </Link>
        )}
        {/* Paying on this phone: straight to Apple / Google. With access but
            no purchase here there is nothing to manage: no row. */}
        {premium.loading ? null : !premium.isPremium ? (
          <Link href="/premium" className={ROW}>
            <RowIcon icon={Crown} color="#eab308" />
            <span className="flex-1 whitespace-nowrap">{d.premium.profileCta}</span>
            <span className="min-w-0 hyphens-auto break-words text-[14.5px] [hyphenate-limit-chars:12] text-muted">{premiumHint(d.premium, locale)}</span>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
          </Link>
        ) : premium.source === "device" ? (
          <button type="button" className={cn(ROW, "cursor-pointer")} onClick={() => void manageSubscription()}>
            <RowIcon icon={Crown} color="#eab308" />
            <span className="flex-1">{d.profile.manageSubscription}</span>
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
          </button>
        ) : null}
        {/* Founders only: their hand-set Premium is off here by default,
            so they see what a free user sees. */}
        {isAdminEmail(user?.email) && (
          <div className={ROW}>
            <RowIcon icon={Crown} color="#3f3f46" />
            <span className="min-w-0 flex-1">
              <span className="block">{a.adminPremium}</span>
              <span className="block text-[12.5px] leading-snug text-muted">{a.adminPremiumHint}</span>
            </span>
            <Toggle on={adminPremium} label={a.adminPremium} onChange={setAdminUsesPremium} />
          </div>
        )}
      </Section>

      <Section title={a.preferences}>
        <div className={cn(ROW, "flex-wrap gap-y-2.5")}>
          <RowIcon icon={Moon} color="#6366f1" />
          <span className="flex-1">{a.appearance}</span>
          <div role="radiogroup" aria-label={a.appearance} className="flex w-full gap-1 rounded-xl bg-surface-muted p-1">
            {THEMES.map((option) => {
              // What is stored is only known on the device, never when the
              // page is built: nothing is marked until it is mounted.
              const active = mounted && theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    void hapticTap();
                    setTheme(option.value);
                  }}
                  className={cn(
                    "flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] text-[14px] font-medium transition-colors",
                    active ? "bg-background font-semibold text-foreground shadow-sm" : "text-muted",
                  )}
                >
                  <option.icon className="h-4 w-4" />
                  {a[option.label]}
                </button>
              );
            })}
          </div>
        </div>
        <button type="button" className={cn(ROW, "cursor-pointer")} onClick={() => setLanguageOpen((open) => !open)}>
          <RowIcon icon={Globe} color="#0ea5e9" />
          <span className="flex-1">{a.language}</span>
          <span className="text-[14.5px] text-muted">{LANGUAGES.find((l) => l.value === locale)?.label}</span>
          <ChevronRight className={cn("h-4.5 w-4.5 shrink-0 text-muted/60 transition-transform", languageOpen && "rotate-90")} />
        </button>
        {languageOpen &&
          LANGUAGES.map((language) => (
            <button
              key={language.value}
              type="button"
              onClick={() => {
                setLocale(language.value);
                setLanguageOpen(false);
              }}
              className={cn(ROW, "min-h-[48px] cursor-pointer pl-[58px]", language.value === locale && "font-semibold text-accent")}
            >
              <span className="flex-1">{language.label}</span>
              {language.value === locale && <Check className="h-4.5 w-4.5" />}
            </button>
          ))}

        {/* The reminder is a local notification: it only exists in the app. */}
        <div className="app-only">
          <div className={ROW}>
            <RowIcon icon={Bell} color="#f97316" />
            <span className="min-w-0 flex-1">
              <span className="block">{a.reminder}</span>
              <span className="block text-[12.5px] leading-snug text-muted">
                {reminder.enabled ? fill(r.on[reminder.days], { time }) : a.reminderHint}
              </span>
            </span>
            <Toggle
              on={reminder.enabled}
              label={a.reminder}
              disabled={busy}
              onChange={(next) => (next ? turnReminderOn(reminder.hour, reminder.minute) : turnReminderOff())}
            />
          </div>
          {reminder.enabled && (
            <label className={cn(ROW, "min-h-[48px] border-t border-border pl-[58px]")}>
              <span className="flex-1">{r.timeLabel}</span>
              <input
                type="time"
                value={time}
                disabled={busy}
                onChange={(event) => {
                  const [hour, minute] = event.target.value.split(":").map(Number);
                  if (Number.isNaN(hour) || Number.isNaN(minute)) return;
                  turnReminderOn(hour, minute);
                }}
                className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-foreground"
              />
            </label>
          )}
          {reminderDenied && <p className="px-4 pb-3 text-[12.5px] text-danger">{r.denied}</p>}
        </div>

        <div className={cn(ROW, "app-only")}>
          <RowIcon icon={Vibrate} color="#8b5cf6" />
          <span className="flex-1">{a.haptics}</span>
          <Toggle
            on={haptics}
            label={a.haptics}
            onChange={(next) => {
              setHapticsEnabled(next);
              setHaptics(next);
              if (next) void hapticTap();
            }}
          />
        </div>
        <div className={cn(ROW, "app-only")}>
          <RowIcon icon={Volume2} color="#0ea5e9" />
          <span className="flex-1">{a.sounds}</span>
          <Toggle
            on={sounds}
            label={a.sounds}
            onChange={(next) => {
              setSoundsEnabled(next);
              setSounds(next);
              if (!next) return;
              wakeSounds();
              soundChord();
            }}
          />
        </div>
      </Section>

      <Section title={a.privacy}>
        {/* Turning it on shows the full explanation first (AiConsentSheet). */}
        <div className={cn(ROW, "app-only")}>
          <RowIcon icon={ShieldCheck} color="#10b981" />
          <span className="min-w-0 flex-1">
            <span className="block">{d.aiConsent.profileTitle}</span>
            <span className="block text-[12.5px] leading-snug text-muted">
              {aiGranted ? d.aiConsent.profileGranted : d.aiConsent.profileNotGranted}
            </span>
          </span>
          <Toggle
            on={aiGranted}
            label={d.aiConsent.profileTitle}
            onChange={(next) => {
              if (next) window.dispatchEvent(new Event(AI_CONSENT_REQUEST_EVENT));
              else setAiConsent(false);
            }}
          />
        </div>
        <AnalyticsRow />
        <Link href="/privacy" className={ROW}>
          <RowIcon icon={FileText} color="#3f3f46" />
          <span className="flex-1">{d.appLegal.privacy}</span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </Link>
        <Link href="/terms" className={ROW}>
          <RowIcon icon={FileText} color="#3f3f46" />
          <span className="flex-1">{d.appLegal.terms}</span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </Link>
      </Section>

      <Section title={a.help}>
        <Link href="/settings/evaluation" className={ROW}>
          <RowIcon icon={Gauge} color="#4f46e5" />
          <span className="min-w-0 flex-1">
            <span className="block">{a.howScored}</span>
            <span className="block text-[12.5px] leading-snug text-muted">{a.howScoredHint}</span>
          </span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </Link>
        <Link href="/home?tutorial=1" className={ROW}>
          <RowIcon icon={GraduationCap} color="#14b8a6" />
          <span className="flex-1">{a.tutorialRow}</span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </Link>
        <Link href="/support" className={ROW}>
          <RowIcon icon={LifeBuoy} color="#ec4899" />
          <span className="flex-1">{d.appLegal.support}</span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </Link>
        <button
          type="button"
          className={cn(ROW, "cursor-pointer")}
          onClick={async () => {
            const result = await shareText(a.shareAppText, "https://eloq-oral.com");
            if (result === "shared") logEvent("share", { method: "system", content_type: "app" });
          }}
        >
          <RowIcon icon={Share2} color="#eab308" />
          <span className="flex-1">{a.shareApp}</span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </button>
      </Section>

      <AccountActions withSignOut />

      {version && <p className="text-center text-[11.5px] text-muted">{fill(a.version, { v: version })}</p>}
    </div>
  );
}
