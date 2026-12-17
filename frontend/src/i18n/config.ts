export const LOCALES = ["ru", "ky", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ru";
/** Cookie, в которой хранится выбранный язык (её же читает next-intl на сервере) */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const LOCALE_NAMES: Record<Locale, string> = {
  ru: "Русский",
  ky: "Кыргызча",
  en: "English",
};

/** Для форматирования дат и чисел (toLocaleDateString и т.п.) */
export const INTL_TAG: Record<Locale, string> = {
  ru: "ru-RU",
  ky: "ky-KG",
  en: "en-GB",
};

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}
