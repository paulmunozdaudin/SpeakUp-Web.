"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

/** Light, dark, or whatever the device is set to. */
export type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
  setDarkScreen: (colour: string | null) => void;
  setLightScreen: (on: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "eloq-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** What applies until the user chooses, on the website and in the apps,
 *  whatever the device is set to. */
const DEFAULT_THEME: Theme = "light";

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    // localStorage unavailable (private mode, etc.)
  }
  return DEFAULT_THEME;
}

function deviceIsDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia(DARK_QUERY).matches;
}

/** In the app, the status bar's clock and icons must contrast with the
 *  screen: light on dark, dark on light. Older builds of the app have no
 *  such plugin; then the bar keeps following the device. */
async function syncStatusBar(dark: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  const root = document.documentElement;
  if (!Capacitor.isPluginAvailable("StatusBar")) {
    // The bar's text follows the device. If the chosen theme is the other
    // one, the clock would be white on white (or black on black): a strip
    // in the device's colour goes behind it (globals.css).
    const deviceDark = deviceIsDark();
    if (deviceDark === dark) root.removeAttribute("data-statusbar");
    else root.setAttribute("data-statusbar", deviceDark ? "dark" : "light");
    return;
  }
  root.removeAttribute("data-statusbar");
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    // "Dark" is the style for a dark screen: light text.
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch {
    // Nothing to do: the bar just keeps its style.
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);
  const [deviceDark, setDeviceDark] = useState(deviceIsDark);
  const [darkScreen, setDarkScreen] = useState<string | null>(null);
  const [lightScreen, setLightScreen] = useState(false);

  // "System" follows the device, also while the app is open.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => setDeviceDark(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme: "light" | "dark" =
    theme === "system" ? (deviceDark ? "dark" : "light") : theme;

  /** What is on the screen: a few screens are only drawn in light. */
  const shownTheme = lightScreen ? "light" : resolvedTheme;

  // Keep the <html> class in sync (the init script handles first paint).
  useEffect(() => {
    const dark = shownTheme === "dark";
    document.documentElement.classList.toggle("dark", dark);
    // The browser's own bars (and form controls) follow the chosen theme,
    // not only the device's.
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  }, [shownTheme]);

  // The phone's bar goes with what is on screen, whatever the theme.
  useEffect(() => {
    const dark = darkScreen !== null || shownTheme === "dark";
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", darkScreen ?? (dark ? "#09090b" : "#fafafa")));
    void syncStatusBar(dark);
  }, [shownTheme, deviceDark, darkScreen]);

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore — the choice then lasts for this visit only.
    }
    setThemeState(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, setDarkScreen, setLightScreen }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/** While there is a `colour`, a dark one all over the screen, the clock and
 *  the battery of the phone are seen over it, also in the light theme. Leaving
 *  puts them back. */
export function useDarkScreen(colour: string | null): void {
  const { setDarkScreen } = useTheme();
  useEffect(() => {
    if (!colour) return;
    setDarkScreen(colour);
    return () => setDarkScreen(null);
  }, [colour, setDarkScreen]);
}

/** While mounted, the screen is seen in light whatever theme was chosen. */
export function useLightScreen(): void {
  const { setLightScreen } = useTheme();
  useEffect(() => {
    setLightScreen(true);
    return () => setLightScreen(false);
  }, [setLightScreen]);
}

/**
 * Inline script injected in <head> to set the theme class before hydration,
 * preventing a flash of the wrong theme. With nothing stored, it is light.
 */
export const themeInitScript = `
(function () {
  try {
    var t = localStorage.getItem("${STORAGE_KEY}");
    if (t === "dark" || (t === "system" && window.matchMedia("${DARK_QUERY}").matches)) {
      document.documentElement.classList.add("dark");
      document.documentElement.style.colorScheme = "dark";
    }
  } catch (e) {}
})();
`;
