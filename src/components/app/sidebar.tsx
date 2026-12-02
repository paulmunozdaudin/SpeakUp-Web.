"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  GraduationCap,
  History,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mic,
  User,
  Zap,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LanguageToggle } from "@/components/theme/language-toggle";
import { useUser } from "@/hooks/use-user";
import { signOut } from "@/services/auth.service";
import { useDict } from "@/lib/i18n";
import { hapticTap } from "@/lib/native";
import { cn } from "@/utils/cn";

/** Desktop sidebar + mobile bottom navigation (a different tab bar inside
 *  the native app). Every link here works for guests — logging in only
 *  adds cross-device sync, never gates a page. */
export function Sidebar() {
  const d = useDict();
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useUser();

  // The same five places on a phone as in the app: home, challenges,
  // practise, progress, profile. Exam prep and the history stay in the
  // desktop sidebar; on a phone they are one tap away from Practise and
  // from Progress.
  const navItems = [
    { href: "/home", label: d.common.home, icon: Home },
    { href: "/challenges", label: d.nav.challenges, icon: Zap },
    { href: "/practice", label: d.nav.practice, icon: Mic },
    { href: "/exam", label: d.nav.examMode, icon: GraduationCap, mobile: false },
    { href: "/dashboard", label: d.nav.dashboard, icon: LayoutDashboard },
    { href: "/history", label: d.nav.history, icon: History, mobile: false },
    { href: "/profile", label: d.nav.profile, icon: User },
  ];

  async function handleLogout() {
    await signOut();
    router.push("/");
    router.refresh();
  }

  const items = navItems.map((item) => {
    const active =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    return { ...item, active };
  });

  const isAt = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const appTabs = [
    { href: "/home", label: d.common.home, icon: Home, active: isAt("/home") },
    { href: "/challenges", label: d.nav.challenges, icon: Zap, active: isAt("/challenges") },
    { href: "/practice", label: d.nav.practice, icon: Mic, record: true, active: isAt("/practice") || isAt("/interview") || isAt("/exam") },
    { href: "/dashboard", label: d.nav.dashboard, icon: BarChart3, active: isAt("/dashboard") || isAt("/history") },
    { href: "/profile", label: d.nav.profile, icon: User, active: isAt("/profile") || isAt("/settings") },
  ];

  return (
    <>
      {/* Mobile top bar — just the logo, so there's always a way back home.
          Padded for the notch/status bar (matters as an installed PWA). */}
      <header className="web-only fixed inset-x-0 top-0 z-40 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-end border-b border-border bg-surface/90 px-4 pb-2.5 backdrop-blur-xl md:hidden">
        <Logo href="/home" />
      </header>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-surface px-4 py-6 md:flex">
        <Logo href="/" className="px-2" />
        <nav className="mt-10 flex flex-1 flex-col gap-2">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3.5 rounded-xl px-4 py-3.5 text-base font-medium transition-colors",
                item.active
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-surface-muted hover:text-foreground",
              )}
            >
              <item.icon className="h-5.5 w-5.5" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-between border-t border-border pt-4">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
              {d.common.logOut}
            </button>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <LogIn className="h-4 w-4" />
              {d.common.logIn}
            </Link>
          )}
          <div className="flex items-center">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </aside>

      {/* Native app tab bar: four destinations around Practise, which is the
          one that stands out — a plain disc, labelled like the others. */}
      <nav className="app-only app-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl">
        <div className="mx-auto flex h-[58px] max-w-md items-center px-2">
          {appTabs.map((tab) =>
            tab.record ? (
              <Link
                key={tab.href}
                href={tab.href}
                aria-label={tab.label}
                onClick={() => void hapticTap()}
                className="flex flex-1 flex-col items-center gap-1 text-[10.5px] font-medium text-foreground"
              >
                <span className="-mt-5 flex h-[46px] w-[46px] items-center justify-center rounded-full bg-accent text-white ring-4 ring-background">
                  <tab.icon className="h-[23px] w-[23px]" strokeWidth={2} />
                </span>
                {tab.label}
              </Link>
            ) : (
              <Link
                key={tab.href}
                href={tab.href}
                onClick={() => void hapticTap()}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 text-[10.5px] font-medium",
                  tab.active ? "text-foreground" : "text-muted",
                )}
              >
                <tab.icon className="h-[23px] w-[23px]" strokeWidth={tab.active ? 2.4 : 1.9} />
                {tab.label}
              </Link>
            ),
          )}
        </div>
      </nav>

      {/* Mobile bottom nav — padded for the home indicator (matters as an
          installed PWA). */}
      <nav className="web-only fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {items.filter((item) => item.mobile !== false).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors active:scale-95",
              item.active ? "text-accent" : "text-muted",
            )}
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
