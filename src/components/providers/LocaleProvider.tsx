"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import {
  TRANSLATIONS,
  LANG_CODE_MAP,
  LOCALE_TAG_MAP,
  RTL_LANG_CODES,
  type AppLanguage,
  type AppDateFormat,
} from "@/i18n";

export type { AppLanguage, AppDateFormat };

interface LocaleContextValue {
  language: string;
  langCode: string;
  localeTag: string;
  timeZone: string;
  dateFormat: AppDateFormat;
  setLanguage: (lang: string) => void;
  setTimeZone: (tz: string) => void;
  setDateFormat: (fmt: AppDateFormat) => void;
  t: (key: string, fallback?: string) => string;
  formatDate: (date: string | Date) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  language: "English",
  langCode: "en",
  localeTag: "en-US",
  timeZone: "UTC",
  dateFormat: "MM/DD/YYYY",
  setLanguage: () => {},
  setTimeZone: () => {},
  setDateFormat: () => {},
  t: (key, fallback) => TRANSLATIONS.en[key] || fallback || key,
  formatDate: (d) => String(d),
});

/** Keeps <html lang> and <html dir> in step with the active language. */
function applyDocumentLanguage(language: string) {
  if (typeof document === "undefined") return;
  const code = LANG_CODE_MAP[language] || "en";
  document.documentElement.lang = code;
  document.documentElement.dir = RTL_LANG_CODES.has(code) ? "rtl" : "ltr";
}

function languageForCode(code: string): string | null {
  const match = Object.keys(LANG_CODE_MAP).find(
    (name) => name !== "English (US)" && LANG_CODE_MAP[name] === code,
  );
  return match || null;
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<string>("English");
  const [timeZone, setTimeZoneState] = useState<string>("UTC");
  const [dateFormat, setDateFormatState] = useState<AppDateFormat>("MM/DD/YYYY");

  useEffect(() => {
    queueMicrotask(() => {
      const savedLocaleCode = localStorage.getItem("pulmoai_locale");
      const savedLang = localStorage.getItem("pulmoai-language");
      const savedTz = localStorage.getItem("pulmoai-timezone");
      const savedFmt = localStorage.getItem("pulmoai-dateformat") as AppDateFormat | null;

      const localeName = savedLocaleCode ? languageForCode(savedLocaleCode) : null;
      if (localeName) {
        setLanguageState(localeName);
        applyDocumentLanguage(localeName);
      } else if (savedLang && LANG_CODE_MAP[savedLang]) {
        setLanguageState(savedLang);
        applyDocumentLanguage(savedLang);
      }
      if (savedTz) setTimeZoneState(savedTz);
      if (savedFmt) setDateFormatState(savedFmt);
    });

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "pulmoai-language" && e.newValue && LANG_CODE_MAP[e.newValue]) {
        setLanguageState(e.newValue);
        applyDocumentLanguage(e.newValue);
      }
      if (e.key === "pulmoai-timezone" && e.newValue) {
        setTimeZoneState(e.newValue);
      }
      if (e.key === "pulmoai-dateformat" && e.newValue) {
        setDateFormatState(e.newValue as AppDateFormat);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const setLanguage = useCallback((lang: string) => {
    const normalized = LANG_CODE_MAP[lang] ? lang : "English";
    setLanguageState(normalized);
    if (typeof window !== "undefined") {
      const code = LANG_CODE_MAP[normalized] || "en";
      localStorage.setItem("pulmoai-language", normalized);
      localStorage.setItem("pulmoai_locale", code);
      document.cookie = `NEXT_LOCALE=${code}; path=/; max-age=31536000; SameSite=Lax`;
      applyDocumentLanguage(normalized);
    }
  }, []);

  const setTimeZone = useCallback((tz: string) => {
    setTimeZoneState(tz);
    if (typeof window !== "undefined") {
      localStorage.setItem("pulmoai-timezone", tz);
    }
  }, []);

  const setDateFormat = useCallback((fmt: AppDateFormat) => {
    setDateFormatState(fmt);
    if (typeof window !== "undefined") {
      localStorage.setItem("pulmoai-dateformat", fmt);
    }
  }, []);

  const langCode = LANG_CODE_MAP[language] || "en";
  const localeTag = LOCALE_TAG_MAP[langCode] || "en-US";

  const t = useCallback(
    (key: string, fallback?: string) => {
      return TRANSLATIONS[langCode]?.[key] || TRANSLATIONS.en[key] || fallback || key;
    },
    [langCode],
  );

  const formatDate = useCallback(
    (input: string | Date) => {
      const d = input instanceof Date ? input : new Date(input);
      if (Number.isNaN(d.getTime())) return String(input);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      if (dateFormat === "DD/MM/YYYY") return `${dd}/${mm}/${yyyy}`;
      if (dateFormat === "YYYY-MM-DD") return `${yyyy}-${mm}-${dd}`;
      return `${mm}/${dd}/${yyyy}`;
    },
    [dateFormat],
  );

  const contextValue = useMemo(
    () => ({
      language,
      langCode,
      localeTag,
      timeZone,
      dateFormat,
      setLanguage,
      setTimeZone,
      setDateFormat,
      t,
      formatDate,
    }),
    [language, langCode, localeTag, timeZone, dateFormat, setLanguage, setTimeZone, setDateFormat, t, formatDate],
  );

  return (
    <LocaleContext.Provider value={contextValue}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
