"use client";

import { useEffect } from "react";

/** <html lang> статичен в оболочке страницы — выставляем фактический язык. */
export function HtmlLang({ locale }: { locale: string }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
