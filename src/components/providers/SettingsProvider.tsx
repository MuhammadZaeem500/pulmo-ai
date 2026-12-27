"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { settingsService } from "@/services/settings.service";

export interface UserPreferences {
  emailNotifications: boolean;
  appointmentReminders: boolean;
  healthTips: boolean;
  language: string;
  timeZone: string;
  darkMode: boolean;
  theme: string;
}

interface SettingsContextValue {
  preferences: UserPreferences | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  updatePreference: <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => Promise<void>;
  updateMultiplePreferences: (
    updates: Partial<UserPreferences>
  ) => Promise<void>;
  loadPreferences: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

/** Returns true only when a bearer token is available in the browser session. */
function hasAuthToken(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    localStorage.getItem("accessToken") || localStorage.getItem("token")
  );
}

// Global subscribers for real-time updates
const subscribers = new Set<() => void>();

export function subscribeToSettingsChanges(callback: () => void) {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}

function notifySubscribers() {
  subscribers.forEach(callback => callback());
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPreferencesInternal = useCallback(async () => {
    try {
      // Preferences are patient-scoped and require auth. Skip the request when
      // no token exists (e.g. public pages or a signed-out session) so we never
      // fire an unauthenticated call that returns 401.
      if (!hasAuthToken()) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      let retries = 3;

      while (retries > 0) {
        try {
          const prefs = await settingsService.getPreferences();
          if (prefs) {
            setPreferences({
              emailNotifications: prefs.emailNotifications ?? true,
              appointmentReminders: prefs.appointmentReminders ?? true,
              healthTips: prefs.healthTips ?? false,
              language: prefs.language ?? "English",
              timeZone: prefs.timeZone ?? "UTC",
              darkMode: Boolean(prefs.darkMode),
              theme: prefs.theme ?? "light",
            });
          }
          setError(null);
          break;
        } catch (err: unknown) {
          const errorObj = err as { message?: string; statusCode?: number };

          // A 401/403 means the token is missing, expired or invalid. Retrying
          // immediately cannot fix that, so surface it once instead of spamming.
          if (errorObj.statusCode === 401 || errorObj.statusCode === 403) {
            setError(errorObj.message || "Failed to load preferences");
            break;
          }

          retries--;
          console.error(`Failed to load preferences (${retries} retries left):`, errorObj);
          if (retries === 0) {
            setError(errorObj?.message || "Failed to load preferences");
            console.error("Failed to load preferences after 3 attempts", errorObj);
          } else {
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }
      setLoading(false);
    } catch (err) {
      console.error("Failed to load preferences", err);
    }
  }, []);

  // Load preferences on mount
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial mount data hydration is required
    void loadPreferencesInternal();
    
    // Set up polling for real-time updates (every 60 seconds)
    const pollInterval = setInterval(() => {
      void loadPreferencesInternal();
    }, 60000);

    return () => clearInterval(pollInterval);
  }, [loadPreferencesInternal]);

  const updatePreference = useCallback(
    async <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      setSaving(true);
      setError(null);

      try {
        // Optimistic update
        setPreferences((prev) => {
          if (!prev) return null;
          return { ...prev, [key]: value };
        });

        // Send to backend
        const payload = { [key]: value };
        await settingsService.updatePreferences(payload as Record<string, unknown>);
        
        notifySubscribers();
      } catch (err: unknown) {
        const errorObj = err as { message?: string };
        setError(errorObj?.message || "Failed to update preference");
        console.error("Failed to update preference", errorObj);
        await loadPreferencesInternal();
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [loadPreferencesInternal]
  );

  const updateMultiplePreferences = useCallback(
    async (updates: Partial<UserPreferences>) => {
      setSaving(true);
      setError(null);

      try {
        // Optimistic update
        setPreferences((prev) => {
          if (!prev) return null;
          return { ...prev, ...updates };
        });

        // Send to backend
        await settingsService.updatePreferences(updates as Record<string, unknown>);
        
        notifySubscribers();
      } catch (err: unknown) {
        const errorObj = err as { message?: string };
        setError(errorObj?.message || "Failed to update preferences");
        console.error("Failed to update preferences", errorObj);
        await loadPreferencesInternal();
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [loadPreferencesInternal]
  );

  const loadPreferences = useCallback(async () => {
    await loadPreferencesInternal();
  }, [loadPreferencesInternal]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      setSaving(true);
      setError(null);

      try {
        await settingsService.changePassword(currentPassword, newPassword);
      } catch (err: unknown) {
        const errorObj = err as { message?: string };
        setError(errorObj?.message || "Failed to change password");
        throw err;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const deleteAccount = useCallback(async () => {
    setSaving(true);
    setError(null);

    try {
      await settingsService.deleteAccount();
    } catch (err: unknown) {
      const errorObj = err as { message?: string };
      setError(errorObj?.message || "Failed to delete account");
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  const refreshPreferences = useCallback(async () => {
    await loadPreferencesInternal();
  }, [loadPreferencesInternal]);

  return (
    <SettingsContext.Provider
      value={{
        preferences,
        loading,
        saving,
        error,
        updatePreference,
        updateMultiplePreferences,
        loadPreferences,
        changePassword,
        deleteAccount,
        refreshPreferences,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return context;
}
