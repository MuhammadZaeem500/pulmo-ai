"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";

export type AppTheme = "light" | "dark" | "system" | "Light" | "Blue Dark" | "Teal" | "teal";
export type SidebarWidthMode = "Compact" | "Default" | "Wide";

interface ThemeContextValue {
  theme: AppTheme;
  isDark: boolean;
  sidebarWidth: SidebarWidthMode;
  setTheme: (theme: AppTheme) => void;
  setSidebarWidth: (width: SidebarWidthMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  isDark: false,
  sidebarWidth: "Default",
  setTheme: () => {},
  setSidebarWidth: () => {},
});

function resolveIsDark(theme: AppTheme): boolean {
  if (theme === "dark" || theme === "Blue Dark") return true;
  if (theme === "system") {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  }
  return false;
}

function isTealTheme(theme: AppTheme): boolean {
  return theme === "Teal" || theme === "teal";
}

function applyThemeToDom(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const dark = resolveIsDark(theme);

  root.classList.remove("dark", "light");
  root.classList.add(dark ? "dark" : "light");

  if (isTealTheme(theme)) {
    root.setAttribute("data-theme", "teal");
  } else if (dark) {
    root.setAttribute("data-theme", "dark");
  } else {
    root.setAttribute("data-theme", "light");
  }
}

/** Which portal the current route belongs to. */
function portalFromPath(pathname: string | null): string {
  const first = (pathname ?? "").split("/")[1] ?? "";
  if (first === "patient" || first === "doctor" || first === "admin") {
    return first;
  }
  return "public";
}

/**
 * Stable identity for the signed-in account. Themes are scoped per account so
 * that two people sharing a browser never inherit each other's appearance.
 */
function getIdentity(): string {
  if (typeof window === "undefined") return "guest";
  try {
    const raw = localStorage.getItem("user");
    if (raw) {
      const user = JSON.parse(raw) as { uid?: string; id?: string; role?: string };
      const id = user?.uid || user?.id;
      if (id) {
        const role = user?.role ? String(user.role).toLowerCase() : "user";
        return `${role}-${id}`;
      }
    }
  } catch {
    // Ignore malformed stored user data.
  }
  return localStorage.getItem("firebaseUid") || "guest";
}

/** Portal + account scoped storage key for the theme preference. */
export function getThemeStorageKey(portal: string): string {
  return `pulmoai-theme-${portal}:${getIdentity()}`;
}

/** Returns the locally chosen theme for a portal, if the user has one. */
export function getStoredTheme(portal: string): AppTheme | null {
  if (typeof window === "undefined") return null;
  try {
    return (localStorage.getItem(getThemeStorageKey(portal)) as AppTheme | null) || null;
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const portal = portalFromPath(pathname);

  const [theme, setThemeState] = useState<AppTheme>("light");
  const [sidebarWidth, setSidebarWidthState] = useState<SidebarWidthMode>("Default");
  const [isDark, setIsDark] = useState(false);

  // Themes are namespaced by portal AND account. Previously the key was only
  // account-based, so changing the patient theme also changed the doctor/admin
  // theme — and guests on the same device all shared a single "default" theme.
  const resolveThemeStorageKey = useCallback(
    () => getThemeStorageKey(portal),
    [portal],
  );

  const getSidebarStorageKey = useCallback(
    () => `pulmoai-sidebar-width-${portal}:${getIdentity()}`,
    [portal],
  );

  // Load the scoped theme whenever the portal changes (e.g. navigating from the
  // patient portal to the admin portal) or on first mount.
  useEffect(() => {
    queueMicrotask(() => {
      const themeKey = resolveThemeStorageKey();
      const sidebarKey = getSidebarStorageKey();

      // First visit (nothing saved): follow the OS preference, as the bootstrap script does.
      const savedTheme = (localStorage.getItem(themeKey) as AppTheme) || "system";
      const savedWidth =
        (localStorage.getItem(sidebarKey) as SidebarWidthMode) || "Default";

      setThemeState(savedTheme);
      setSidebarWidthState(savedWidth);
      setIsDark(resolveIsDark(savedTheme));
      applyThemeToDom(savedTheme);
    });
  }, [resolveThemeStorageKey, getSidebarStorageKey]);

  useEffect(() => {
    if (theme !== "system" || typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      setIsDark(media.matches);
      applyThemeToDom("system");
    };
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [theme]);

  const setTheme = useCallback(
    (nextTheme: AppTheme) => {
      setThemeState(nextTheme);
      setIsDark(resolveIsDark(nextTheme));
      if (typeof window !== "undefined") {
        localStorage.setItem(resolveThemeStorageKey(), nextTheme);
      }
      applyThemeToDom(nextTheme);
    },
    [resolveThemeStorageKey],
  );

  const setSidebarWidth = useCallback(
    (nextWidth: SidebarWidthMode) => {
      setSidebarWidthState(nextWidth);
      if (typeof window !== "undefined") {
        localStorage.setItem(getSidebarStorageKey(), nextWidth);
      }
    },
    [getSidebarStorageKey],
  );

  return (
    <ThemeContext.Provider
      value={{ theme, isDark, sidebarWidth, setTheme, setSidebarWidth }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
