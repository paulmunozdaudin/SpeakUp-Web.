"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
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
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMounted } from "@/hooks/use-mounted";
import { useUser } from "@/hooks/use-user";
import { appleCodeForAccountDeletion } from "@/lib/social-auth";
import { useTheme, type Theme } from "@/components/theme/theme-provider";
import { useOnboarding } from "@/hooks/use-onboarding";
import { useFreeQuota } from "@/hooks/use-free-quota";
import { usePremium } from "@/hooks/use-premium";
import { useDict, useLocale, type Locale } from "@/lib/i18n";
import { fill } from "@/lib/challenges";
import { isAdminEmail } from "@/lib/admin";
import { premiumHint } from "@/lib/plans";
import { ADMIN_PREVIEW_EVENT, adminUsesPremium, setAdminUsesPremium } from "@/lib/admin-preview";
import {
  AI_CONSENT_CHANGE_EVENT,
  AI_CONSENT_REQUEST_EVENT,
  hasAiConsent,
  setAiConsent,
} from "@/lib/ai-consent";
import { hapticTap, hapticsEnabled, isNativeApp, setHapticsEnabled, shareText } from "@/lib/native";
import {
  DEFAULT_REMINDER,
  disableReminder,
  enableReminder,
  formatTime,
  readReminder,
  type ReminderSettings,
} from "@/lib/reminders";
import {
  ANALYTICS_CONSENT_EVENT,
  analyticsAvailable,
  getAnalyticsConsent,
  logEvent,
  setAnalyticsConsent,
} from "@/lib/analytics";
import { signOut } from "@/services/auth.service";
import { authHeaders } from "@/lib/firebase/client";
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

function Section({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title && (
        <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted">{title}</h2>
      )}
      <div className="divide-y divide-border overflow-hidden rounded-3xl bg-surface">{children}</div>
    </section>
  );
}

function RowIcon({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  return (
    <span
      className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] text-white"
      style={{ backgroundColor: color }}
    >
      <Icon className="h-[17px] w-[17px]" />
    </span>
  );
}

const ROW = "flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left text-[15.5px]";

function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-7 w-[46px] shrink-0 cursor-pointer rounded-full transition-colors disabled:opacity-60",
        on ? "bg-[#34d399]" : "bg-foreground/20",
      )}
    >
      <span
        className={cn(
          "absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white transition-all",
          on ? "left-[21px]" : "left-[3px]",
        )}
      />
    </button>
  );
}

/**
 * Everything you can change, in one place: account, appearance (light,
 * dark or the device's), language, the daily
 * reminder, vibration, the permission to analyse with AI, legal and help.
 * Reached from the gear on the profile.
 */
export default function SettingsPage() {
  const d = useDict();
  const a = d.appUi;
  const r = d.challenges.reminder;
  const router = useRouter();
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
  const [aiGranted, setAiGranted] = useState(false);
  // null: there is nothing to measure here (1.0 apps).
  const [analyticsOn, setAnalyticsOn] = useState<boolean | null>(null);
  const [adminPremium, setAdminPremium] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  // Stored preferences and the app's version are browser-only facts.
  useEffect(() => {
    const syncConsent = () => setAiGranted(hasAiConsent());
    const syncAnalytics = () => setAnalyticsOn(analyticsAvailable() ? getAnalyticsConsent() === "granted" : null);
    const syncAdmin = () => setAdminPremium(adminUsesPremium());
    /* eslint-disable react-hooks/set-state-in-effect */
    setReminder(readReminder());
    setHaptics(hapticsEnabled());
    syncConsent();
    syncAnalytics();
    syncAdmin();
    /* eslint-enable react-hooks/set-state-in-effect */
    window.addEventListener(AI_CONSENT_CHANGE_EVENT, syncConsent);
    window.addEventListener(ANALYTICS_CONSENT_EVENT, syncAnalytics);
    window.addEventListener(ADMIN_PREVIEW_EVENT, syncAdmin);
    if (isNativeApp()) {
      import("@capacitor/app")
        .then(({ App }) => App.getInfo())
        .then((info) => setVersion(info.version))
        .catch(() => {});
    }
    return () => {
      window.removeEventListener(AI_CONSENT_CHANGE_EVENT, syncConsent);
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, syncAnalytics);
      window.removeEventListener(ADMIN_PREVIEW_EVENT, syncAdmin);
    };
  }, []);

  const name =
    user?.fullName || plan?.name || d.profile.guestName;

  async function turnReminderOn(hour: number, minute: number) {
    setBusy(true);
    const ok = await enableReminder(hour, minute, { title: r.notificationTitle, body: r.notificationBody });
    setReminderDenied(!ok);
    if (ok) setReminder({ enabled: true, hour, minute });
    setBusy(false);
  }

  async function turnReminderOff() {
    setBusy(true);
    await disableReminder();
    setReminder((current) => ({ ...current, enabled: false }));
    setBusy(false);
  }

  async function handleSignOut() {
    setAccountBusy(true);
    await signOut();
    router.push(isNativeApp() ? "/home" : "/");
  }

  async function handleDelete() {
    setAccountBusy(true);
    setDeleteError(false);
    // Made with Apple: Apple asks to confirm, so its access can be revoked.
    const appleAuthorizationCode = await appleCodeForAccountDeletion(user?.providers);
    const response = await fetch("/api/account/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await authHeaders()) },
      body: JSON.stringify(appleAuthorizationCode ? { appleAuthorizationCode } : {}),
    }).catch(() => null);
    if (!response?.ok) {
      setDeleteError(true);
      setAccountBusy(false);
      return;
    }
    await signOut().catch(() => {});
    router.push(isNativeApp() ? "/home" : "/");
  }

  const time = formatTime(reminder.hour, reminder.minute);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <Link href={locked ? "/premium" : "/profile"} className="-ml-1 inline-flex items-center text-[13px] font-semibold text-muted">
          <ChevronLeft className="h-4.5 w-4.5" />
          {locked ? d.premium.name : d.profile.title}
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
        <Link href="/premium" className={ROW}>
          <RowIcon icon={Crown} color="#eab308" />
          <span className="flex-1">{d.premium.name}</span>
          <span className="text-[14.5px] text-muted">
            {premium.loading
              ? ""
              : premium.isPremium
                ? d.premium.profileActiveHint
                : premiumHint(d.premium, locale)}
          </span>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-muted/60" />
        </Link>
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
                {reminder.enabled ? fill(r.on, { time }) : a.reminderHint}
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
        {analyticsOn !== null && (
          <div className={ROW}>
            <RowIcon icon={BarChart3} color="#0ea5e9" />
            <span className="min-w-0 flex-1">
              <span className="block">{d.analyticsConsent.settingsTitle}</span>
              <span className="block text-[12.5px] leading-snug text-muted">
                {analyticsOn ? d.analyticsConsent.settingsOn : d.analyticsConsent.settingsOff}
              </span>
            </span>
            <Toggle on={analyticsOn} label={d.analyticsConsent.settingsTitle} onChange={setAnalyticsConsent} />
          </div>
        )}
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

      {user && (
        <>
          <Section>
            <button
              type="button"
              disabled={accountBusy}
              onClick={handleSignOut}
              className={cn(ROW, "cursor-pointer justify-center font-semibold text-danger disabled:opacity-60")}
            >
              {d.common.logOut}
            </button>
            {!confirmingDelete && (
              <button
                type="button"
                disabled={accountBusy}
                onClick={() => setConfirmingDelete(true)}
                className={cn(ROW, "cursor-pointer justify-center font-medium text-danger disabled:opacity-60")}
              >
                {d.profile.deleteAccount}
              </button>
            )}
          </Section>

          {confirmingDelete && (
            <div className="rounded-3xl border border-danger/30 bg-danger/10 p-4">
              <p className="text-sm text-danger">{d.profile.deleteAccountWarning}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={accountBusy}
                  onClick={handleDelete}
                  className="h-11 cursor-pointer rounded-2xl bg-danger px-4 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {d.profile.deleteAccountConfirm}
                </button>
                <button
                  type="button"
                  disabled={accountBusy}
                  onClick={() => setConfirmingDelete(false)}
                  className="h-11 cursor-pointer rounded-2xl bg-surface px-4 text-sm font-semibold"
                >
                  {d.common.cancel}
                </button>
              </div>
              {deleteError && <p className="mt-3 text-sm text-danger">{d.profile.deleteAccountError}</p>}
            </div>
          )}
        </>
      )}

      {version && <p className="text-center text-[11.5px] text-muted">{fill(a.version, { v: version })}</p>}
    </div>
  );
}
