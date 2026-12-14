import { en, type TranslationKey } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { de } from "./de";

export type { TranslationKey };
export type AppLanguage = "English" | "English (US)" | "Spanish" | "French" | "German";
export type AppDateFormat = "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";

export const LANG_CODE_MAP: Record<string, string> = {
  English: "en",
  "English (US)": "en",
  Spanish: "es",
  French: "fr",
  German: "de",
};

export const LOCALE_TAG_MAP: Record<string, string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
};

/**
 * Language codes written right-to-left. None of the current locales are RTL;
 * add e.g. "ur" or "ar" here together with its translation file and the
 * provider will set <html dir="rtl"> automatically.
 */
export const RTL_LANG_CODES: ReadonlySet<string> = new Set(["ar", "ur", "fa", "he"]);

export const TRANSLATIONS: Record<string, Record<string, string>> = {
  en,
  es,
  fr,
  de,
};
