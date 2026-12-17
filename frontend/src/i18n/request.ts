import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE } from "./config";
import { messagesFor } from "./messages";

/** Язык берём из cookie (без префикса в адресе): выбор сохраняется между визитами. */
export default getRequestConfig(async () => {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(value) ? value : DEFAULT_LOCALE;
  return {
    locale,
    messages: messagesFor(locale),
    timeZone: "Asia/Bishkek",
  };
});
