"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useLocale } from "@/components/providers/LocaleProvider";
import { LANG_CODE_MAP, RTL_LANG_CODES } from "@/i18n";
import { Globe, ChevronDown } from "lucide-react";

const LANGUAGE_OPTIONS = [
  { code: "English", label: "English", flag: "🇺🇸" },
  { code: "Spanish", label: "Español", flag: "🇪🇸" },
  { code: "French", label: "Français", flag: "🇫🇷" },
  { code: "German", label: "Deutsch", flag: "🇩🇪" },
  { code: "Urdu", label: "اردو", flag: "🇵🇰" },
];

function syncLocaleToDocument(languageName: string) {
  const code = LANG_CODE_MAP[languageName] || "en";
  localStorage.setItem("pulmoai_locale", code);
  document.cookie = `NEXT_LOCALE=${code}; path=/; max-age=31536000; SameSite=Lax`;
  document.documentElement.lang = code;
  document.documentElement.dir = RTL_LANG_CODES.has(code) ? "rtl" : "ltr";
}

export function LanguageSwitcher() {
  const { language, setLanguage } = useLocale();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useClickOutside(dropdownRef, () => setIsOpen(false), isOpen);

  const handleSelectLanguage = (languageName: string) => {
    setLanguage(languageName);
    syncLocaleToDocument(languageName);
    setIsOpen(false);
    router.refresh();
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 hover:text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
        aria-label="Language settings"
        aria-expanded={isOpen}
      >
        <Globe className="w-4 h-4" />
        <span className="text-xs sm:text-sm font-medium hidden sm:inline">
          {LANGUAGE_OPTIONS.find((l) => l.code === language)?.label ||
            (language === "English (US)" ? "English" : language)}
        </span>
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute end-0 mt-2 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-50 py-1 overflow-hidden">
          {LANGUAGE_OPTIONS.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => handleSelectLanguage(lang.code)}
              className={`flex items-center gap-2 w-full px-3 py-2 text-sm transition-colors cursor-pointer ${
                language === lang.code || (language === "English (US)" && lang.code === "English")
                  ? "bg-blue-50 text-blue-600"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span>{lang.flag}</span>
              <span>{lang.label}</span>
              {(language === lang.code || (language === "English (US)" && lang.code === "English")) && (
                <span className="ms-auto text-xs text-blue-600">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const LanguageDropdown = LanguageSwitcher;
