import { useLocale } from "next-intl";
import { useMemo } from "react";
import { INTL_TAG, type Locale } from "./config";

export type DatePreset = "date" | "dayMonth" | "dayMonthShort" | "long" | "shortYear" | "dateTime" | "time";

const PRESETS: Record<DatePreset, Intl.DateTimeFormatOptions> = {
  date: { day: "2-digit", month: "2-digit", year: "numeric" },
  dayMonth: { day: "numeric", month: "long" },
  dayMonthShort: { day: "numeric", month: "short" },
  long: { day: "numeric", month: "long", year: "numeric" },
  shortYear: { day: "numeric", month: "short", year: "numeric" },
  dateTime: { dateStyle: "short", timeStyle: "short" },
  time: { hour: "2-digit", minute: "2-digit" },
};

const KY_MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const KY_SHORT = ["янв.", "фев.", "мар.", "апр.", "май", "июн.", "июл.", "авг.", "сен.", "окт.", "ноя.", "дек."];

let kySupported: boolean | null = null;
/** Не во всех браузерах есть кыргызские данные Intl (например, часть сборок Chrome). */
function hasKyrgyzIntl(): boolean {
  if (kySupported === null) {
    try {
      kySupported = Intl.DateTimeFormat.supportedLocalesOf(["ky"]).length > 0;
    } catch {
      kySupported = false;
    }
  }
  return kySupported;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Кыргызский формат без Intl: 23-январь, 2027-ж., 23.01.2027. */
export function formatKyrgyz(d: Date, preset: DatePreset, utc = false): string {
  const day = utc ? d.getUTCDate() : d.getDate();
  const month = utc ? d.getUTCMonth() : d.getMonth();
  const year = utc ? d.getUTCFullYear() : d.getFullYear();
  const hh = pad(utc ? d.getUTCHours() : d.getHours());
  const mm = pad(utc ? d.getUTCMinutes() : d.getMinutes());
  switch (preset) {
    case "date":
      return `${pad(day)}.${pad(month + 1)}.${year}`;
    case "dayMonth":
      return `${day}-${KY_MONTHS[month]}`;
    case "dayMonthShort":
      return `${day}-${KY_SHORT[month]}`;
    case "long":
      return `${year}-ж., ${day}-${KY_MONTHS[month]}`;
    case "shortYear":
      return `${year}-ж. ${day}-${KY_SHORT[month]}`;
    case "dateTime":
      return `${pad(day)}.${pad(month + 1)}.${String(year).slice(2)} ${hh}:${mm}`;
    case "time":
      return `${hh}:${mm}`;
  }
}

export function formatDate(input: Date | string, locale: Locale, preset: DatePreset, utc = false): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  if (locale === "ky" && !hasKyrgyzIntl()) return formatKyrgyz(d, preset, utc);
  return d.toLocaleString(INTL_TAG[locale], { ...PRESETS[preset], ...(utc ? { timeZone: "UTC" } : {}) });
}

export function formatNumber(n: number, locale: Locale): string {
  // Для кыргызского разделители разрядов как в русском (пробел)
  return n.toLocaleString(locale === "ky" ? "ru-RU" : INTL_TAG[locale]);
}

/** Форматирование дат и чисел на текущем языке. */
export function useFormat() {
  const locale = useLocale();
  return useMemo(
    () => ({
      date: (d: Date | string, preset: DatePreset = "date", utc = false) => formatDate(d, locale, preset, utc),
      number: (n: number) => formatNumber(n, locale),
    }),
    [locale],
  );
}
