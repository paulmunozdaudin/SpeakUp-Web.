"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

/** Light, dark, or whatever the device is set to. */
export type Theme = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "eloq-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** What applies until the user chooses: light on the website, dark in the
 *  app (it opens on a dark loading screen). */
function defaultTheme(): Theme {
  return typeof document !== "undefined" && document.documentElement.classList.contains("native-app")
    ? "dark"
    : "light";
}

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {
    // localStorage unavailable (private mode, etc.)
  }
  return defaultTheme();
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

  // "System" follows the device, also while the app is open.
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => setDeviceDark(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme: "light" | "dark" =
    theme === "system" ? (deviceDark ? "dark" : "light") : theme;

  // Keep the <html> class in sync (the init script handles first paint).
  useEffect(() => {
    const dark = resolvedTheme === "dark";
    document.documentElement.classList.toggle("dark", dark);
    // The browser's own bars (and form controls) follow the chosen theme,
    // not only the device's.
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", dark ? "#09090b" : "#fafafa"));
    void syncStatusBar(dark);
  }, [resolvedTheme, deviceDark]);

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore — the choice then lasts for this visit only.
    }
    setThemeState(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/**
 * Inline script injected in <head> to set the theme class before hydration,
 * preventing a flash of the wrong theme. With nothing stored, the website
 * is light; the app's own script (nativeInitScript) makes it dark there.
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
