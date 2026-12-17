import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { catalog } from "@/i18n/catalog";

type ErrorCode = keyof typeof catalog.errors;

function isErrorCode(code: string): code is ErrorCode {
  return Object.prototype.hasOwnProperty.call(catalog.errors, code);
}

/** Текст ошибки по коду API на текущем языке. Неизвестный код — общее «что-то пошло не так». */
export function useErrorText(): (code: string) => string {
  const t = useTranslations("errors");
  return useCallback((code: string) => t(isErrorCode(code) ? code : "UNKNOWN_ERROR"), [t]);
}

/** Время окончания блокировки (часы:минуты) в формате языка. */
export function formatLockedUntil(iso: unknown, localeTag: string): string | null {
  if (typeof iso !== "string") return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString(localeTag, { hour: "2-digit", minute: "2-digit" });
}

/** @deprecated временно, до перевода всех экранов */
export function errorMessage(code: string): string {
  return (isErrorCode(code) ? catalog.errors[code] : catalog.errors.UNKNOWN_ERROR)[0];
}
