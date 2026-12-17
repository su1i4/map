import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { HtmlLang } from "./html-lang";

/** Провайдер переводов: язык из cookie запроса. Рендерится внутри Suspense корневого layout. */
export async function IntlRoot({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Bishkek">
      <HtmlLang locale={locale} />
      {children}
    </NextIntlClientProvider>
  );
}
